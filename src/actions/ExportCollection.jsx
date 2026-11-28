import ActionRegistry, { ActionKind } from './ActionRegistry';
import DownloadIcon from '@mui/icons-material/CloudDownload';
import { saveAs } from 'file-saver';
import { tap } from 'rxjs/operators';
import API from '../services/ApiService';

function ExportCollection({ record }) {
  return API.get('setup', 'collection', record.id, 'digest', 'export', { responseType: 'blob' }).pipe(
    tap(data => {
      if (data) {
        saveAs(data, record.name + '.json');
      }
    })
  );
}

export default ActionRegistry.register(ExportCollection, {
  kind: ActionKind.member,
  arity: 1,
  executable: true,
  icon: DownloadIcon,
  title: 'Export JSON',
  onlyFor: [{ namespace: 'Setup', name: 'Collection' }]
});
