import React, { useEffect, useRef } from 'react';
import { Box, Tooltip } from "@mui/material";
import IconButton from '@mui/material/IconButton';
import ActionRegistry, { ActionKind } from "./ActionRegistry";
import { useContainerContext } from "./ContainerContext";
import { useSpreadState } from "../common/hooks";
import useResizeObserver from "@react-hook/resize-observer";
import { useTheme } from '@mui/material/styles';
import MoreIcon from "@mui/icons-material/MoreVert";
import Refresh from "@mui/icons-material/Refresh";
import MenuItem from "@mui/material/MenuItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import Menu from "@mui/material/Menu";
import Index from './Index';
import { useTenantReadOnly } from '../layout/TenantContext';

function match(target, criteria) {
  const keys = Object.keys(criteria);
  let i = 0;
  while (i < keys.length) {
    if (criteria[keys[i]] !== target[keys[i]]) {
      return false;
    }
    i++;
  }
  return true;
}

function ActionPicker(
  { disabled, kind, arity, selectedKey, onAction, dataType, selectedItems: customSelectedItems, record: customRecord }
) {
  const [state, setState] = useSpreadState({
    actions: [],
    width: 0
  });

  const theme = useTheme();
  const readOnly = useTenantReadOnly();

  const { actions, width, moreEl, config } = state;

  const [containerState] = useContainerContext();

  const { selectedItems, actionKey, record } = containerState;

  const frame = useRef(null);

  const reorder = (a, b) => {
    let groupA = a.group ? a.group : 0,
      groupB = b.group ? b.group : 0;

    if (groupA > groupB) {
      return 1;
    }
    if (groupA < groupB) {
      return -1;
    }
    return 0;
  };

  useEffect(() => {
    if (dataType) {
      const items = (customSelectedItems?.length && customSelectedItems) ||
        (customRecord && [customRecord]) ||
        (selectedItems?.length && selectedItems) ||
        (record && [record]) || [];

      const subscription = dataType.config().subscribe(config => {
        const k = arity === 1 ? ActionKind.member : kind;
        const actions = [];

        (
          config.onlyActions ||
          ActionRegistry.findBy(
            { kind: k, arity },
            { kind: k, bulkable: true },
            { kind: undefined, arity },
            { kind: undefined, bulkable: true },
          )
        ).forEach(
          action => {
            if (readOnly && !action.readOnly) return;
            if (
              (arity === 1 || !action.bulkable || !action.bulkableExceptions || !action.bulkableExceptions.find(
                criteria => match(dataType, criteria)
              )) &&
              (!action.onlyFor || action.onlyFor.find(criteria => match(dataType, criteria))) &&
              (!action.onlyForMembers || (
                items.length === 1 && action.onlyForMembers.find(
                  criteria => match(items[0], criteria)
                )
              ))
            ) {
              if (
                action.onlyFor || !config.crud || !action.crud || (
                  !action.crud.find(op => config.crud.indexOf(op) === -1)
                )) {
                actions.push(action)
              }
            }
          }
        );

        setState({ actions: actions.sort(reorder), config });
      });

      return () => subscription.unsubscribe();
    } else {
      setState({ actions: [] });
    }
  }, [dataType, arity, kind, selectedItems, record, customSelectedItems, customRecord, readOnly]);

  useResizeObserver(frame, entry => setState({ width: Math.floor(entry.contentRect.width) }));

  const handleAction = actionKey => () => {
    setState({ moreEl: null });
    onAction(actionKey);
  };

  const parseSpacing = (value) => typeof value === 'number' ? value : parseFloat(value);
  let max = Math.max(
    0,
    Math.floor((width - parseSpacing(theme.spacing(0.5))) / parseSpacing(theme.spacing(6)))
  );

  if (max < actions.length) {
    max--;
  }

  const iconFor = action => (config.actions && config.actions[action.key]?.icon) || action.icon;

  const actionsControls = [];

  let cursor = 0;
  for (let i = 0; i < max && i < actions.length; i++) {
    cursor++;
    const action = actions[i];

    let Icon = iconFor(action);

    let title = typeof action.title === "function"
      ? action.title.call(this, containerState)
      : action.title;

    if (actionKey === Index.key) {
      if (action.key === Index.key) {
        Icon = Refresh;
        title = 'Refresh List'
      }
    }

    actionsControls.push(
      <Tooltip key={`action_${action.key}`}
               title={title}
               arrow>
        <IconButton
          aria-label={action.title}
          color={selectedKey === action.key ? (action.activeColor || 'primary') : 'default'}
          onClick={handleAction(action.key)}
          disabled={disabled}
          sx={{
            ...(selectedKey === action.key ? { background: theme.palette.background.default } : {}),
          }}
          size="large">
          <Icon />
        </IconButton>
      </Tooltip>
    );
  }

  let menu;
  if (max < actions.length) {
    actionsControls.push(
      <Tooltip key="_more_actions" title="More" arrow>
        <IconButton
          disabled={disabled}
          onClick={({ target }) => setState({ moreEl: target })}
          size="large">
          <MoreIcon />
        </IconButton>
      </Tooltip>
    );
    menu = [];
    while (cursor < actions.length) {
      const action = actions[cursor];
      const Icon = iconFor(action);
      const title = typeof action.title === "function"
        ? action.title.call(this, containerState)
        : action.title;
      menu.push(
        <MenuItem key={`action_${action.key}`} button onClick={handleAction(action.key)}>
          <ListItemIcon>
            <Icon />
          </ListItemIcon>
          {title}
        </MenuItem>
      );
      cursor++;
    }
    menu = (
      <Menu anchorEl={moreEl}
            keepMounted
            open={Boolean(moreEl)}
            onClose={() => setState({ moreEl: null })}>
        {menu}
      </Menu>
    );
  }

  return (
    <Box
      ref={frame}
      sx={{
        display: 'flex',
        flexGrow: 1,
        color: theme.palette.text.secondary,
        minWidth: theme.spacing(6),
        overflow: 'hidden',
        pl: theme.spacing(0.5),
        justifyContent: 'flex-end',
      }}>
      {actionsControls}
      {menu}
    </Box>
  );
}

export default ActionPicker;
