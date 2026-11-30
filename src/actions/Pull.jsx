import React, { useEffect, useRef, useState } from 'react';
import ActionRegistry, { ActionKind } from "./ActionRegistry";
import FormEditor from "../components/FormEditor";
import { DataType } from "../services/DataTypeService";
import API from "../services/ApiService";
import { FormRootValue } from "../services/FormValue";
import PullIcon from "@mui/icons-material/SaveAlt";
import { switchMap } from "rxjs/operators";
import { firstValueFrom, of } from "rxjs";
import { useSpreadState } from "../common/hooks";
import Loading from "../components/Loading";
import InfoAlert from "./InfoAlert";
import { ExecutionMonitor } from "./ExecutionMonitor";
import { Alert, Button } from "@mui/material";

function pullParametersSchema(pull_parameters) {
  const properties = {};
  const requiredProperties = [];
  const schema = { type: 'object', properties, required: requiredProperties };
  pull_parameters.forEach(({ id, label, type, many, required, description }) => {
    const propertySchema = properties[id] = { title: label, description };
    if (many) {
      propertySchema.type = 'array';
      if (type) {
        propertySchema.items = { type }
      }
    } else if (type) {
      propertySchema.type = type;
    }
    if (required) {
      requiredProperties.push(id);
    }
  });
  if (!requiredProperties.length) {
    delete schema.required;
  }
  return schema;
}

const Pull = ({ dataType, docked, record, onSubjectPicked, height }) => {

  const [state, setState] = useSpreadState();

  const value = useRef(new FormRootValue({}));

  const { pull_parameters, formDataType } = state;
  const [execution, setExecution] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const startPull = parameters => API.post(
    'setup', 'cross_shared_collection', record.id, 'digest', 'pull', { pull_parameters: parameters }
  );

  useEffect(() => {
    const subscription = dataType.get(record.id, {
      viewport: '{pull_parameters {id label type many required description}}'
    }).subscribe(
      ({ pull_parameters }) => {
        pull_parameters = pull_parameters || [];
        const formDataType = DataType.from({
          name: 'Pull',
          schema: pullParametersSchema(pull_parameters)
        });

        setState({ pull_parameters, formDataType });
      }
    );

    return () => subscription.unsubscribe();
  }, [dataType, record.id]);

  const handleFormSubmit = (_, formValue) => {
    const value = formValue.get();
    const pp = {};
    pull_parameters.forEach(({ id }) => pp[id] = value[id]);
    return of(true).pipe(
      switchMap(() => {
        let error;
        pull_parameters.forEach(p => {
          const parameter = pp[p.id];
          if (p.required && (parameter == null || parameter === '' ||
              (Array.isArray(parameter) && !parameter.length))) {
            error = { [p.id]: ['is required'] };
          }
        });
        if (error) {
          throw ({ response: { data: error } });
        }

        return startPull(pp);
      })
    );
  };

  const prepareEmptyPull = async () => {
    setSubmitting(true);
    setSubmitError('');
    try {
      const receipt = await firstValueFrom(startPull({}));
      if (!receipt?.task) throw new Error('Cenit did not return a pull task');
      setExecution(receipt);
    } catch (error) {
      setSubmitError(error.response?.data?.error_description || error.message || 'Could not prepare pull');
    } finally {
      setSubmitting(false);
    }
  };

  if (execution) {
    return <ExecutionMonitor dataType={dataType} value={execution} onSubjectPicked={onSubjectPicked} />;
  }

  if (formDataType) {
    return (
      <div className="relative">
        <InfoAlert title="Prepare package pull"
                   message="Cenit will prepare a change preview. Nothing is applied until you review it." />
        {pull_parameters.length ? (
          <FormEditor docked={docked}
                      dataType={formDataType}
                      height={height}
                      submitIcon={<PullIcon component="svg" />}
                      onFormSubmit={handleFormSubmit}
                      onSubjectPicked={onSubjectPicked}
                      successControl={ExecutionMonitor}
                      value={value.current} />
        ) : (
          <>
            <Button disabled={submitting} onClick={prepareEmptyPull} startIcon={<PullIcon />}>
              Prepare pull
            </Button>
            {submitError && <Alert severity="error">{submitError}</Alert>}
          </>
        )}
      </div>
    );
  }

  return <Loading />;
};

export default ActionRegistry.register(Pull, {
  kind: ActionKind.member,
  arity: 1,
  icon: PullIcon,
  title: 'Pull',
  onlyFor: [
    {
      namespace: 'Setup',
      name: 'CrossSharedCollection'
    }]
});
