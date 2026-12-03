import React, { useEffect } from "react";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import HistoryIcon from "@mui/icons-material/History";
import KeyboardArrowRightIcon from "@mui/icons-material/KeyboardArrowRightRounded";
import KeyboardArrowLeftIcon from "@mui/icons-material/KeyboardArrowLeftRounded";
import KeyboardArrowDown from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUp from "@mui/icons-material/KeyboardArrowUp";
import { ButtonBase, IconButton, Tooltip, Typography, useTheme } from "@mui/material";
import Box from "@mui/material/Box";
import Loading from "../components/Loading";
import Skeleton from '@mui/material/Skeleton';
import ConfigService from "../services/ConfigService";
import Subjects, {
  DataTypeSubject,
  EmbeddedAppSubject,
  MenuSubject,
  TabsSubject,
} from "../services/subject";
import Collapse from "@mui/material/Collapse";
import zzip from "../util/zzip";
import localStorage from '../util/localStorage'
import { useSpreadState } from "../common/hooks";
import { useMainContext } from "./MainContext";
import { DataType } from "../services/DataTypeService";
import FrezzerLoader from "../components/FrezzerLoader";
import { isSuperAdmin, useTenantContext } from "./TenantContext";
import EmbeddedAppService from "../services/EnbeddedAppService";
import brandLogoUrl from "../util/brandLogoUrl";
import { appBarHeight } from "./AppBar";

function NavItem({ icon, onClick, disabled, text, isRoot, isOpen, dense }) {
  return (
    <ListItemButton
      component="button"
      type="button"
      disabled={disabled}
      aria-label={typeof text === 'string' ? text : undefined}
      onClick={onClick}
      aria-expanded={isRoot ? Boolean(isOpen) : undefined}
      selected={Boolean(isOpen)}
      sx={{
        width: '100%',
        minHeight: dense ? 34 : 40,
        px: 1.25,
        py: dense ? 0.25 : 0.5,
        gap: 1.25,
        color: 'text.secondary',
        '&.Mui-selected': { color: 'secondary.main', bgcolor: 'secondary.light' },
        '&.Mui-selected:hover': { bgcolor: '#dbe8ff' },
        '& .MuiListItemIcon-root': {
          minWidth: 22,
          color: 'inherit',
          '& svg': { width: 20, height: 20 },
        },
        '& .MuiListItemText-primary': {
          fontSize: 14,
          fontWeight: isRoot || isOpen ? 650 : 500,
        },
      }}>
      <ListItemIcon>{icon}</ListItemIcon>
      <ListItemText primary={text} slotProps={{ primary: { noWrap: true, component: 'span' } }} />
      {isRoot && (isOpen ? <KeyboardArrowUp fontSize="small" /> : <KeyboardArrowDown fontSize="small" />)}
    </ListItemButton>
  );
}

function NavSubject({ subject, onClick }) {
  const [state, setState] = useSpreadState();
  const theme = useTheme();

  const { icon, title } = state;

  useEffect(() => {
    const subscription = zzip(
      subject.navIcon(),
      subject.quickNavTitle()
    ).subscribe(([icon, title]) => setState({ icon, title }));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const subscription = subject
      .navTitle()
      .subscribe((action) => setState({ title: action.title }));
    return () => subscription.unsubscribe();
  }, [subject]);

  let text;
  let navIcon;
  if (title) {
    navIcon = icon;
    text = title;
  } else {
    navIcon = (
      <Skeleton
        variant="circular"
        component="div"
        width={theme.spacing(3)}
        height={theme.spacing(3)}
      />
    );
    text = <Skeleton variant="text" component="div" />;
  }

  return (
    <NavItem icon={navIcon} disabled={!title} text={text} onClick={onClick} />
  );
}

export const navigationWidth = (theme) => theme.spacing(30);
export const collapsedNavigationWidth = (theme) => theme.spacing(8);

function NavGroup({ title, IconComponent, items, open, onClick, onSelect }) {
  const [tenantState] = useTenantContext();

  const { user } = tenantState;

  const userRoles = user.roles || [];

  const isSuperUser = isSuperAdmin(user);

  items = (items || []).filter(
    ({ superUser, roles }) =>
      (!superUser || isSuperUser) &&
      (!roles || userRoles.find((role) => roles.includes(role)))
  );

  return (
    <>
      <NavItem
        text={title}
        icon={<IconComponent />}
        onClick={onClick}
        isRoot={true}
        isOpen={open}
      />
      <Collapse in={open}>
        <List
          component="div"
          sx={{ borderLeft: 1, borderColor: 'divider', ml: 2.5, pl: 0.75, py: 0.5 }}>
          {items.map((item, index) => (
            <NavItem
              key={`item_${index}`}
              text={item.title}
              icon={item.icon}
              dense={true}
              onClick={() => onSelect(item, title)}
            />
          ))}
        </List>
      </Collapse>
    </>
  );
}

export default function Navigation({ xs, frameHeight, onToggle }) {
  const [mainContextState, setMainContextState] = useMainContext();

  const { docked } = mainContextState;

  const [state, setState] = useSpreadState({
    navigation: ConfigService.state().navigation || [],
    history: true,
    embeddedApps: [],
    menuGroups: [],
  });

  const { navigation, over, focused, openIndex, item, embeddedApps, menuGroups } = state;
  const theme = useTheme();

  useEffect(() => {
    const subscription = EmbeddedAppService.all().subscribe((embeddedApps) =>
      setState({ embeddedApps })
    );

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const subscription = MenuSubject.instance().config().subscribe((menuConfig) =>
      setState({ menuGroups: menuConfig?.groups || [] })
    );
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (item) {
      const subscription = DataType.find(item.$ref).subscribe((dt) => {
        if (xs) {
          setMainContextState({ mobileNavigationOpen: false });
        }
        if (dt?.id) {
          TabsSubject.next({
            key: DataTypeSubject.for(dt.id).key,
          });
        }
        setState({ item: null });
      });
      return () => subscription.unsubscribe();
    }
  }, [item, xs]);

  useEffect(() => {
    const subscription = ConfigService.navigationChanges().subscribe(
      (navigation) =>
        setTimeout(() =>
          setState({
            navigation: navigation || [],
            disabled: true,
          })
        )
    );
    return () => subscription.unsubscribe();
  }, []);

  const setOver = (over) => setState({ over });

  const select = (key) => () => {
    if (xs) {
      setMainContextState({ mobileNavigationOpen: false });
    }
    TabsSubject.next({ key });
  };

  const handleHomeAccess = select(MenuSubject.instance().key);

  const selectItem = (item, text) => {
    localStorage.set(`${item.$ref.name}`, text);
    setState({ item });
  };

  let menuItems = menuGroups.map((group, index) => (
    <NavGroup
      {...group}
      key={`g_${index}`}
      open={index === openIndex}
      onClick={() => setState({ openIndex: index === openIndex ? -1 : index })}
      onSelect={selectItem}
    />
  ));

  const openEmbeddedApp = (id) => select(EmbeddedAppSubject.for(id).key);

  embeddedApps.forEach(({ id, title }) =>
    menuItems.push(
      <NavSubject
        key={`embedded_app_${id}`}
        subject={EmbeddedAppSubject.for(id)}
        onClick={openEmbeddedApp(id)}
      />
    )
  );

  let nav;
  if (navigation) {
    nav = navigation
      .map(({ key }) => {
        const subject = Subjects[key];
        return (
          subject && (
            <NavSubject
              key={key}
              subject={Subjects[key]}
              onClick={select(key)}
            />
          )
        );
      })
      .filter((item) => item);
    nav = (
      <List component="div" sx={{ px: 1.25, py: 1.5 }}>
        <NavItem
          icon={<HistoryIcon />}
          text="Recent"
          isRoot
          isOpen={openIndex === "recent"}
          onClick={() => setState({ openIndex: openIndex === "recent" ? -1 : "recent" })}
        />
        <Collapse in={openIndex === "recent"}>
          <List component="div" sx={{ borderLeft: 1, borderColor: 'divider', ml: 2.5, pl: 0.75, py: 0.5 }}>
            {nav}
          </List>
        </Collapse>
        {menuItems}
      </List>
    );
  } else {
    nav = <Loading />;
  }

  const open = xs || docked || over || focused;

  return (
    <Box
      component="nav"
      aria-label="Workspace navigation"
      sx={{
        position: xs || docked ? 'relative' : 'absolute',
        zIndex: 1200,
        flexShrink: 0,
        order: 0,
        width: xs ? '100%' : open ? navigationWidth(theme) : collapsedNavigationWidth(theme),
        height: xs ? 'auto' : `calc(${frameHeight})`,
        mt: xs ? 0 : `calc(-1 * ${appBarHeight(theme)})`,
        backgroundColor: 'background.default',
        borderRadius: { xs: 0, sm: 1.5 },
        overflow: 'hidden',
        boxShadow: !docked && over ? theme.shadows[3] : 'none',
        transition: theme.transitions.create('width', { duration: 170 }),
      }}
      onMouseEnter={() => setOver(true)}
      onMouseLeave={() => setOver(false)}
      onFocus={(event) => {
        if (event.target.matches(':focus-visible')) setState({ focused: true });
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setState({ focused: false });
      }}
    >
      <Box sx={{ overflowY: 'auto', overflowX: 'hidden', height: '100%', scrollbarWidth: 'thin' }}>
        <Box sx={{
          position: 'sticky',
          top: 0,
          zIndex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: appBarHeight(theme),
          px: 1.25,
          backgroundColor: 'background.default',
          borderBottom: 1,
          borderColor: 'divider',
        }}>
          <Tooltip title="Quick Access">
            <ButtonBase onClick={handleHomeAccess} aria-label="Quick Access" sx={{
              gap: 1.25, minHeight: 36, px: 0.875, borderRadius: 1,
              '&:hover': { bgcolor: 'action.hover' },
            }}>
              <img src={brandLogoUrl()} alt="" width="25" height="15" />
              {open && <Typography sx={{ fontSize: 16, fontWeight: 750, letterSpacing: '-0.035em', whiteSpace: 'nowrap' }}>Cenit</Typography>}
            </ButtonBase>
          </Tooltip>
          {!xs && open && (
            <Tooltip title={docked ? 'Collapse navigation' : 'Pin navigation'}>
              <IconButton aria-label={docked ? 'Collapse navigation' : 'Pin navigation'} onClick={onToggle} size="small">
                {docked ? <KeyboardArrowLeftIcon fontSize="small" /> : <KeyboardArrowRightIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
          )}
        </Box>
        <Box sx={open ? {} : {
          '& .MuiListItemText-root, & .MuiListItemButton-root > .MuiSvgIcon-root': { display: 'none' },
          '& .MuiListItemButton-root': { justifyContent: 'center', p: 0.5 },
          '& .MuiCollapse-root': { display: 'none' },
        }}>
          {nav}
        </Box>
        {item && <FrezzerLoader />}
      </Box>
    </Box>
  );
}
