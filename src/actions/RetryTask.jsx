import ActionRegistry, { ActionKind } from "./ActionRegistry";
import RetryIcon from '@mui/icons-material/Replay';
import { TasksHierarchy } from "../config/dataTypes/Setup/Task";
import API from "../services/ApiService";
import { catchError, switchMap } from "rxjs/operators";
import { of, throwError } from "rxjs";

function RetryTask({ dataType, record, containerContext }) {
  return dataType.titleFor(record).pipe(
    switchMap(title => containerContext.confirm({
      title: 'Retry Confirmation',
      message: `Task ${title} will be retried`
    })),
    switchMap(ok => {
      if (ok) {
        return API.post('setup', 'task', record.id, 'digest', 'retry', { localConflict: true }, {}).pipe(
          catchError(error => error.response?.status === 409
            ? containerContext.confirm({
                title: 'Task cannot be retried',
                message: 'The task is active or its state no longer allows a retry.',
                justOk: true
              })
            : throwError(() => error))
        );
      }
      return of(false);
    })
  );
}

export default ActionRegistry.register(RetryTask, {
  kind: ActionKind.member,
  icon: RetryIcon,
  title: 'Retry',
  arity: 1,
  onlyFor: TasksHierarchy,
  executable: true
});
