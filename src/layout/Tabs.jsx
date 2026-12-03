import React, { useEffect, useId, useState, useRef } from 'react';
import { useTheme } from '@mui/material/styles';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Box from '@mui/material/Box';
import CloseIcon from '@mui/icons-material/Clear';
import SwipeableViews from "react-swipeable-views";
import { appBarHeight } from "./AppBar";
import Subjects, { MenuSubject, NavSubject, TabsSubject } from "../services/subject";
import ConfigService from "../services/ConfigService";
import { useSpreadState } from "../common/hooks";
import useResizeObserver from "@react-hook/resize-observer";
import { from } from "rxjs";
import { appRequest } from "../services/AuthorizationService";
import EmbeddedApp from "../components/EmbeddedApp";
import { useMediaQuery } from '@mui/material';
import Dialog from "@mui/material/Dialog";
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';

export const tabsHeight = theme => theme.spacing(5.5);

function ItemTab({ subject, onClose, onCloseAllTabs, onCloseAllKeepMe, isDisabledKeepMe, ...tabProps }) {

  const [title, setTitle] = useState(subject?.titleCache || '...');

  useEffect(() => {
    const subscription = subject.navTitle().subscribe(
      (action) => setTitle(action.title || '...')
    );
    return () => subscription.unsubscribe();
  }, [subject]);

  return (
    <Tab {...tabProps} component={ClosableComponent}
      label={title}
      onClose={onClose}
      onCloseAllTabs={onCloseAllTabs}
      onCloseAllKeepMe={onCloseAllKeepMe}
      isDisabledKeepMe={isDisabledKeepMe} />
  );
}

const CloseTabsDialog = ({
  closeAllKeepMe,
  isDisabledKeepMe,
  handleCloseAllTabs,
  handleCloseBox,
  showCLose,
}) => {
  return (
    <Dialog
      onClose={handleCloseBox}
      open={showCLose}
      sx={{
        '& .MuiBackdrop-root': {
          backdropFilter: "blur(6px) saturate(120%)",
        },
      }}>
      <List component="div" sx={{ p: 0.75 }}>
        <ListItemButton component="button" onClick={handleCloseAllTabs} sx={{ width: '100%' }}>
          <ListItemText primary="Close All Tabs" />
        </ListItemButton>
        <ListItemButton component="button" onClick={closeAllKeepMe} disabled={isDisabledKeepMe}>
          <ListItemText primary="Close All Other Tabs" />
        </ListItemButton>
      </List>
    </Dialog>
  );
};

const ClosableComponent = ({
  children,
  className,
  ref,
  onClose,
  onCloseAllTabs,
  onCloseAllKeepMe,
  isDisabledKeepMe,
  ...buttonProps
}) => {
  const [showCLose, setShowCLose] = useState(false);
  const theme = useTheme();

  const handleTabKey = (event) => {
    if (event.altKey || event.shiftKey || event.ctrlKey || event.metaKey) return;

    const tablist = event.currentTarget.closest('[role="tablist"]');
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    const index = tabs.indexOf(event.currentTarget);
    const right = theme.direction === 'rtl' ? -1 : 1;
    const targets = {
      ArrowLeft: (index - right + tabs.length) % tabs.length,
      ArrowRight: (index + right + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    tabs[targets[event.key]].focus();
  };

  const handleContextMenu = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setShowCLose(true);
  };

  const handleCloseAllTabs = () => {
    setShowCLose(false);
    onCloseAllTabs();
  };

  const closeAllKeepMe = () => {
    setShowCLose(false);
    onCloseAllKeepMe();
  };

  const handleCloseBox = () => setShowCLose(false);

  return (
    <Box role="presentation" sx={{
      display: 'flex',
      alignItems: 'center',
      minWidth: 0,
      flexShrink: 0,
      borderBottom: '2px solid transparent',
      ...(buttonProps['aria-selected'] && { borderColor: 'secondary.main' }),
      '&:hover, &:focus-within': { bgcolor: 'action.hover' },
    }}>
      <Button
        {...buttonProps}
        ref={ref}
        className={className}
        onKeyDown={handleTabKey}
        onContextMenu={handleContextMenu}
        sx={{
          minWidth: 0,
          maxWidth: { xs: 160, sm: 240 },
          minHeight: 36,
          px: 1.25,
          py: 0.75,
          display: 'block',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          color: buttonProps['aria-selected'] ? 'secondary.main' : 'text.secondary',
        }}>
        {children}
      </Button>

      <IconButton aria-label="Close" size="small" sx={{ mr: 0.5 }} onClick={onClose}>
        <CloseIcon fontSize="inherit" />
      </IconButton>

      <CloseTabsDialog
        handleCloseBox={handleCloseBox}
        handleCloseAllTabs={handleCloseAllTabs}
        closeAllKeepMe={closeAllKeepMe}
        showCLose={showCLose}
        isDisabledKeepMe={isDisabledKeepMe}
      />
    </Box>
  );
};


const onSubjectPicked = (key, actionKey) => TabsSubject.next({ key, actionKey });

const initialTabs = {
  tabs: [],
  tabIndex: 0,
  alertBannerHeight: 1
}

export default function NavTabs({ docked, frameHeight, width }) {
  const theme = useTheme();
  const smUp = useMediaQuery(theme.breakpoints.up('sm'));
  const tabGroupId = useId();
  const [state, setState] = useSpreadState(initialTabs);
  const [actionsKeys, setActionKeys] = useSpreadState();

  const { tabs, tabIndex, alertBannerHeight, bannerURL } = state;

  const setTabIndex = tabIndex => {
    setState({ tabIndex });
    NavSubject.next(tabs[tabIndex]);
    ConfigService.update({ tabIndex });
  };

  const alertBanner = useRef(null);

  useResizeObserver(alertBanner, entry => setState({
    alertBannerHeight: Math.ceil(entry.contentRect.height) || 1
  }));

  useEffect(() => {
    const subscription = from(appRequest({ url: '/meta_config' })).subscribe(
      ({ data: { banner_url: bannerURL } }) => setState({ bannerURL })
    );

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const subscription = ConfigService.tenantIdChanges().subscribe(
      () => {
        const { tabs, tabIndex } = ConfigService.state();
        setState({
          tabs: tabs || [],
          tabIndex: Math.max(0, Math.min(tabIndex || 0, (tabs && tabs.length - 1) || 0))
        });
      }
    );
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const subscription = TabsSubject.subscribe(
      ({ key, actionKey }) => {
        const tabIndex = tabs.indexOf(key);
        let config;
        if (tabIndex !== -1) {
          config = { tabIndex };
        } else {
          config = {
            tabs: [...tabs, key],
            tabIndex: tabs.length
          };
        }
        setState(config);
        setActionKeys({ [key]: actionKey });
        ConfigService.update(config);
        NavSubject.next(key); // TODO Notify Nav only if the subject is resolved
      }
    );
    return () => subscription.unsubscribe();
  }, [tabs]);

  const handleClose = index => () => {
    const key = tabs[index];
    const remaining = tabs.filter((_, tabIndex) => tabIndex !== index);
    const selected = index < tabIndex ? tabIndex - 1 : tabIndex;
    const config = { tabs: remaining, tabIndex: Math.max(0, Math.min(selected, remaining.length - 1)) };
    setState(config);
    setActionKeys({ [key]: undefined });
    ConfigService.update(config)
  };

  const handleCloseAllTabs = () => {
    setState(initialTabs);
    ConfigService.update(initialTabs);
  };

  const handleCloseAllKeepMe = (index) => () => {
    const keepTap = {
      tabs: [tabs[index]],
      tabIndex: 0,
    };

    setState(keepTap);
    ConfigService.update(keepTap);
    NavSubject.next(keepTap.tabs[0]);
  };

  const itemTabs = tabs.map(
    (key, index) => <ItemTab key={`tab_${key}`}
      id={`${tabGroupId}-tab-${index}`}
      aria-controls={`${tabGroupId}-panel-${index}`}
      subject={Subjects[key]}
      onClose={handleClose(index)}
      onCloseAllTabs={handleCloseAllTabs}
      onCloseAllKeepMe={handleCloseAllKeepMe(index)}
      isDisabledKeepMe={tabs.length === 1}
    />
  );

  const containerHeight = `${frameHeight} - ${appBarHeight(theme)} - ${tabs.length ? tabsHeight(theme) : '0px'} - ${alertBannerHeight}px`;

  const containers = tabs.map(
    (key, index) => {
      const TabComponent = Subjects[key]?.TabComponent;
      return (
        <div key={`container_${key}`}
          id={`${tabGroupId}-panel-${index}`}
          role="tabpanel"
          aria-labelledby={`${tabGroupId}-tab-${index}`}
          aria-hidden={index !== tabIndex}
          inert={index !== tabIndex}
          style={{ height: `calc(${containerHeight})`, overflow: 'auto' }}>
          <TabComponent docked={docked}
            subject={Subjects[key]}
            height={containerHeight}
            width={width}
            onSubjectPicked={onSubjectPicked}
            onClose={handleClose(index)}
            activeActionKey={actionsKeys[key]} />
        </div>
      );
    }
  ).filter(c => c);

  let banner;
  if (bannerURL) {
    banner = <EmbeddedApp url={bannerURL} autoHeight={true} />;
  }

  const homeSubject = MenuSubject.instance();
  const QuickAccess = homeSubject.TabComponent;

  return (
    <Box
      sx={{
        flexGrow: 1,
        backgroundColor: theme.palette.background.paper,
        position: "relative",
      }}>
      <Box
        ref={alertBanner}
        sx={{
          display: "flex",
          height: "min-content",
          width: "100%",
        }}>
        {banner}
      </Box>
      {tabs.length > 0 ? (
        <>
          <Tabs
            value={tabIndex}
            onChange={(_, nextIndex) => setTabIndex(nextIndex)}
            variant="scrollable"
            scrollButtons="auto"
            aria-label="Workspace tabs"
            sx={{
              height: tabsHeight(theme),
              px: 1,
              borderBottom: 1,
              borderColor: 'divider',
              '& .MuiTabs-indicator': { display: 'none' },
              '& .MuiTabs-scrollButtons': { color: 'text.secondary', '&.Mui-disabled': { opacity: 0 } },
            }}
            allowScrollButtonsMobile>
            {itemTabs}
          </Tabs>
          <SwipeableViews axis={theme.direction === 'rtl' ? 'x-reverse' : 'x'}
            index={tabIndex}
            disabled={!smUp}
            onChangeIndex={nextIndex => setTabIndex(nextIndex)}>
            {containers}
          </SwipeableViews>
        </>
      ) : (
        <Box sx={{ height: `calc(${containerHeight})`, overflow: 'auto' }}>
          <QuickAccess subject={homeSubject} height={containerHeight} />
        </Box>
      )}
    </Box>
  );
}
