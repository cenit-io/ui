import React, { useEffect } from 'react';
import ActionRegistry, { ActionKind } from "./ActionRegistry";
import EditIcon from "@mui/icons-material/Edit";
import FormEditor from "../components/FormEditor";
import { useSpreadState } from "../common/hooks";
import { useContainerContext } from './ContainerContext';
import Show from "./Show";
import { useTenantReadOnly } from '../layout/TenantContext';

const Edit = ({ docked, dataType, record, onSubjectPicked, onUpdate, height }) => {
  const [state, setState] = useSpreadState();

  const containerContext = useContainerContext();
  const [, setContainerState] = containerContext;

  const { config } = state;
  const readOnly = useTenantReadOnly();

  useEffect(() => {
    if (readOnly) setContainerState({ actionKey: Show.key });
    else setContainerState({ breadcrumbActionName: "Edit" });
  }, [readOnly]);

  useEffect(() => {
    const subscription = dataType.config().subscribe(
      config => setState({ config })
    );

    return () => subscription.unsubscribe();
  }, [dataType]);

  if (readOnly) return null;

  const submitable = config && (!config.crud || config.crud.includes('update'));

  return (
    <div className="relative">
      <FormEditor rootId={record.id}
                  docked={docked}
                  dataType={dataType}
                  value={{ id: record.id }}
                  onSubjectPicked={onSubjectPicked}
                  height={height}
                  cancelEditor={() => setContainerState({ actionKey: Show.key })}
                  noSubmitButton={!submitable}
                  onUpdate={onUpdate}
                  formActionKey={Edit.key} />
    </div>
  );
};

export default ActionRegistry.register(Edit, {
  kind: ActionKind.member,
  icon: EditIcon,
  title: 'Edit',
  arity: 1,
  key: 'edit'
});
