import React from 'react';
import { Box, Toolbar, Typography, Chip } from "@mui/material";
import { appBarHeight } from "../layout/AppBar";
import ActionPicker from "./ActionPicker";
import { ActionKind } from "./ActionRegistry";
import { useContainerContext } from "./ContainerContext";
import Index from "./Index";
import Filter, { FilterIcon } from "./Filter";
import IconButton from "@mui/material/IconButton";
import localStorage from '../util/localStorage'

function CollectionActionsToolbar({ dataType, title, selectedKey, onSubjectPicked }) {

  const containerContext = useContainerContext();

  const [containerState, setContainerState] = containerContext;

  const { selectedItems, data, selector, breadcrumbActionName, handleAction } = containerState;
  const hasFilter = Object.keys(selector).length > 0;

  const clearSelection = () => {
    if (selectedItems.length) {
      setContainerState({ selectedItems: [] });
      handleAction(dataType, Index.key, onSubjectPicked);
    } else if (hasFilter) {
      setContainerState({ actionKey: Filter.key });
    }
  };

  let chip;
  if (selectedItems.length) {
    chip = <Chip label={`${selectedItems.length} selected`}
                 component="div"
                 onDelete={clearSelection}
                 sx={(theme) => ({
                   backgroundColor: theme.palette.background.default,
                   color: theme.palette.text.primary,
                   textTransform: "uppercase",
                   border: `2px solid ${theme.palette.text.secondary}`,
                   borderRadius: "4px",
                 })}
    />;
  } else {
    if (data) {
      if (hasFilter) {
        const msg = data.count
          ? `found ${data.count}`
          : 'no records found';
        chip = <Chip label={msg}
                     component="div"
                     color='secondary'
                     onDelete={clearSelection}
                     onClick={clearSelection}
                     deleteIcon={(
                       <IconButton
                         size="small"
                         sx={(theme) => ({
                           color: theme.palette.getContrastText(theme.palette.secondary.main),
                         })}>
                         <FilterIcon />
                       </IconButton>
                     )} />;
      } else {
        const msg = data.count
          ? `about ${data.count}`
          : 'no records found';
        chip = <Chip label={msg} component="div" />;
      }
    }
  }

  const mainSectionTitle = localStorage.get(`${dataType.name}`);

  return (
    <Toolbar component="div" disableGutters
      sx={theme => ({
        px: { xs: 1.5, sm: 3 },
        gap: 1,
        height: appBarHeight(theme),
        bgcolor: 'background.paper',
        borderBottom: 1,
        borderColor: 'divider',
      })}>
      <Box
        sx={(theme) => ({
          flex: '0 1 auto',
          minWidth: 0,
          color: theme.palette.text.primary,
        })}>
        <Typography variant="h6"
                    sx={{
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                    }}
                    component="h6">
          {mainSectionTitle && `${mainSectionTitle} |`} {title} {breadcrumbActionName && ` | ${breadcrumbActionName}`}
        </Typography>
      </Box>
      <Box sx={{ display: { xs: selectedItems.length || hasFilter ? 'block' : 'none', sm: 'block' } }}>
        {chip}
      </Box>
      <ActionPicker kind={ActionKind.collection}
                    primaryActionKey={selectedKey === Index.key && !selectedItems.length ? 'new' : undefined}
                    arity={selectedItems.length}
                    onAction={actionKey => handleAction(dataType, actionKey, onSubjectPicked)}
                    selectedKey={selectedKey}
                    dataType={dataType} />
    </Toolbar>
  );
}

export default CollectionActionsToolbar;
