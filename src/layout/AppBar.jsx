import React, { useEffect } from 'react';
import {
  AppBar,
  Avatar,
  Box,
  CircularProgress,
  ClickAwayListener,
  IconButton,
  Paper,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import WorkspacesOutlined from '@mui/icons-material/WorkspacesOutlined';
import { useTheme } from '@mui/material/styles';
import TenantSelector from "../components/TenantSelector";
import UserCard from "../components/UserCard";
import { DataTypeSubject, MenuSubject, TabsSubject } from "../services/subject";
import Search from "../components/Search";
import MenuIcon from "../icons/MenuIcon";
import { useTenantContext } from "./TenantContext";
import { useMainContext } from "./MainContext";
import zzip from "../util/zzip";
import { DataType } from "../services/DataTypeService";
import { useSpreadState } from "../common/hooks";
import NotificationsIcon from "../icons/NotificationsIcon";
import { TaskMenuIcon } from "../config/dataTypes/Setup/Task";
import Badge from "@mui/material/Badge";
// import NotificationIcon from '@mui/icons-material/CircleNotifications';
import NotificationIcon from '@mui/icons-material/NotificationsActiveOutlined';
import session from '../util/session';
import brandLogoUrl from "../util/brandLogoUrl";

const USER_NOTIFIED = 'USER_NOTIFIED';

export const appBarHeight = theme => theme.spacing(8);

export const DataTypeSelector = { namespace: 'Setup', name: 'DataType' };

export default function ({ onToggle, navWidth }) {

  const [state, setState] = useSpreadState();

  const { idToken } = useMainContext()[0];

  const [tenantState] = useTenantContext();

  const { loading, user } = tenantState;

  const theme = useTheme();
  const smUp = useMediaQuery(theme.breakpoints.up('sm'));

  const { open, notificationDataType, taskDataType } = state;

  useEffect(() => {
    const subscription = zzip(
      DataType.find({ namespace: 'Setup', name: 'SystemNotification' }),
      DataType.find({ namespace: 'Setup', name: 'Task' })
    ).subscribe(
      ([notificationDataType, taskDataType]) => setState({
        notificationDataType,
        taskDataType
      })
    );
    return () => subscription.unsubscribe();
  }, []);

  function handleClick(e) {
    session.set(USER_NOTIFIED, 'true');
    setState({ open: Boolean(e.currentTarget) });
  }

  function handleClose() {
    setState({ open: false });
  }

  if (!smUp && open) {
    handleClose();
  }

  if (!idToken) {
    return <CircularProgress />
  }

  const openDataTypeTab = (id) => {
    if (!id) {
      return;
    }
    const subject = DataTypeSubject.for(id);
    if (subject) {
      TabsSubject.next({ key: subject.key });
    }
  };

  const handlePickNotifications = () => openDataTypeTab(notificationDataType?.id);

  const handlePickTasks = () => openDataTypeTab(taskDataType?.id);

  const handleQuickAccess = () => TabsSubject.next({
    key: MenuSubject.instance().key
  });

  let menu;

  if (open) {
    menu = <ClickAwayListener onClickAway={handleClose}>
      <Paper sx={(currentTheme) => ({
        position: 'absolute',
        zIndex: 1101,
        right: 0,
        width: 'max-content',
        borderRadius: 1.5,
        background: currentTheme.palette.background.paper,
        border: `1px solid ${currentTheme.palette.divider}`,
        boxShadow: currentTheme.shadows[5],
      })}>
        <UserCard idToken={idToken} onClose={handleClose} />
      </Paper>
    </ClickAwayListener>;
  }

  const userNotification = user.need_password_reset && !session.get(USER_NOTIFIED)
    ? (
      <NotificationIcon
        component="svg"
        fontSize="small"
        sx={{
          color: theme.palette.error.main,
          background: theme.palette.background.paper,
          borderRadius: "50%",
        }}
      />
    )
    : undefined;
  const avatar = smUp && (
    <Box sx={{ position: 'relative' }}>
      <Tooltip title="Account">
        <IconButton onClick={handleClick} aria-label="Account" aria-expanded={Boolean(open)} sx={{ p: 0.5 }}>
          <Badge badgeContent={userNotification}>
            <Avatar alt={idToken.name}
              src={idToken.picture}
              sx={{ width: 30, height: 30, bgcolor: 'secondary.light', color: 'secondary.dark', fontSize: 14 }} />
          </Badge>
        </IconButton>
      </Tooltip>
      {menu}
    </Box>
  );

  return (
    <AppBar position="absolute" sx={{
      left: navWidth,
      width: 'auto',
      borderRadius: { xs: 0, sm: '12px 12px 0 0' },
      boxShadow: `inset 0 -1px ${theme.palette.divider}`,
    }}>
      <Toolbar disableGutters sx={{ minHeight: appBarHeight(theme), px: { xs: 1.25, sm: 2.5 }, gap: { xs: 0.25, sm: 1 } }}>
        {smUp ? (
          <Typography variant="subtitle2" color="text.secondary" sx={{ mr: 'auto' }}>
            Integration console
          </Typography>
        ) : (
          <IconButton aria-label="Quick Access" onClick={handleQuickAccess} sx={{ flexShrink: 0 }}>
            <img src={brandLogoUrl()} width="26" height="16" alt="" />
          </IconButton>
        )}

        <Search inputLabel="Switch workspace" placeholder="Switch workspace…" searchIcon={<WorkspacesOutlined fontSize="small" />}
          selectorComponent={TenantSelector}
          disabled={loading} />
        <Tooltip title="Notifications">
          <span>
            <IconButton aria-label="Notifications" disabled={loading} onClick={handlePickNotifications}>
              <NotificationsIcon />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title="Tasks">
          <span>
            <IconButton aria-label="Tasks" disabled={loading} onClick={handlePickTasks}>
              <TaskMenuIcon />
            </IconButton>
          </span>
        </Tooltip>
        {avatar}
        {!smUp && (
          <IconButton aria-label="Menu" onClick={onToggle} disabled={loading}>
            <MenuIcon />
          </IconButton>
        )}
      </Toolbar>
    </AppBar>
  );
}
