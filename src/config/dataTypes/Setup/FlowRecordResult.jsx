import React from 'react';
import Chip from '@mui/material/Chip';
import { CRUD } from '../../../actions/ActionRegistry';

function ResultStatus({ value }) {
  if (value === 'rejected') return <Chip label="Rejected" color="error" size="small" />;
  if (value === 'succeeded') return <Chip label="Succeeded" color="success" size="small" />;
  return value || null;
}

export default {
  title: 'Flow Record Results',
  actions: {
    index: { fields: ['status', 'source_id', 'source_data_type', 'flow', 'execution', 'created_at'] }
  },
  fields: {
    status: { viewer: ResultStatus }
  },
  crud: [CRUD.read]
};
