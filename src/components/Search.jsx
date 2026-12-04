import React from 'react';
import Box from '@mui/material/Box';
import { useTheme } from '@mui/material/styles';
import RecordSelector from "./RecordSelector";
import SearchIcon from '@mui/icons-material/Search';

export default function ({ disabled, dataTypeSelector, onSelect, searchIcon, selectorComponent, inputLabel = "Search data types", placeholder = "Search data types…" }) {
  const theme = useTheme();
  const inputSx = {
    color: 'text.primary',
    width: '100%',
    fontSize: 14,
    '& .MuiInputBase-input': {
      padding: theme.spacing(0.875, 1, 0.875, 4.5),
      textOverflow: 'ellipsis',
    },
  };

  const Selector = selectorComponent || RecordSelector;

  return (
    <Box sx={{
      position: 'relative',
      minWidth: 0,
      width: { xs: '100%', sm: 220 },
      border: 1,
      borderColor: 'divider',
      borderRadius: 1,
      backgroundColor: 'background.paper',
      boxShadow: theme.shadows[1],
      '&:hover': { backgroundColor: 'action.hover' },
      '&:focus-within': { borderColor: 'secondary.main' },
    }}>
      <Box sx={{
        width: theme.spacing(4.5),
        height: '100%',
        position: 'absolute',
        pointerEvents: 'none',
        display: 'grid',
        placeItems: 'center',
        color: 'text.secondary',
      }}>
        {searchIcon || <SearchIcon fontSize="small" />}
      </Box>
      <Selector dataTypeSelector={dataTypeSelector}
                onSelect={onSelect}
                inputSx={inputSx}
                inputLabel={inputLabel}
                placeholder={placeholder}
                disabled={disabled} />
    </Box>
  );
}
