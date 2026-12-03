import React, { useEffect } from 'react';
import Loading from "./Loading";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { DataTypeSubject, TabsSubject } from "../services/subject";
import { DataType } from "../services/DataTypeService";
import Box from "@mui/material/Box";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import List from "@mui/material/List";
import Typography from "@mui/material/Typography";
import Search from "./Search";
import { DataTypeSelector } from "../layout/AppBar";
import FrezzerLoader from "./FrezzerLoader";
import { useSpreadState } from "../common/hooks";
import { useTenantContext } from "../layout/TenantContext";

export default function ({ subject, height }) {

  const [state, setState] = useSpreadState();

  const [tenantState] = useTenantContext();

  const { user } = tenantState;

  const userRoles = user.roles || [];

  const isSuperUser = user.super_admin_enabled && !!userRoles.find(({ name }) => name === 'super_admin');

  const { config, item } = state;

  useEffect(() => {
    const subscription = subject.config().subscribe(
      config => setState({ config })
    );
    subject.computeTitle();
    return () => subscription.unsubscribe();
  }, [subject]);

  useEffect(() => {
    if (item) {
      const subscription = DataType.find(item.$ref).subscribe(
        dt => {
          if (dt?.id) {
            TabsSubject.next({
              key: DataTypeSubject.for(dt.id).key
            });
          }
          setState({ item: null });
        }
      );
      return () => subscription.unsubscribe();
    }
  }, [item]);

  if (!config) {
    return <Loading />;
  }

  const handleSelect = item => () => setState({ item });

  const handleDataTypeSelected = ({ id }) => {
    if (!id) {
      return;
    }
    TabsSubject.next({
      key: DataTypeSubject.for(id).key
    });
  };

  const groups = (config.groups || []).map(group => ({
    ...group,
    items: (group.items || []).filter(
      ({ superUser, roles }) => (
        (!superUser || isSuperUser) &&
        (!roles || userRoles.find(role => roles.includes(role)))
      )
    ),
  })).filter(group => group.items.length > 0)
    .sort((a, b) => a.items.length - b.items.length);

  return (
    <Box component="section" sx={{ minHeight: `calc(${height})`, bgcolor: 'background.paper', p: { xs: 2, sm: 3.5 } }}>
      <Box sx={{ maxWidth: 1312, mx: 'auto' }}>
        <Box sx={{
          display: 'flex',
          alignItems: { xs: 'stretch', sm: 'center' },
          flexDirection: { xs: 'column', sm: 'row' },
          justifyContent: 'space-between',
          gap: 2,
          mb: 3,
        }}>
          <Typography variant="h4" component="h1">Quick Access</Typography>
          <Search dataTypeSelector={DataTypeSelector}
            onSelect={({ record }) => handleDataTypeSelected(record)} />
        </Box>

        <Box sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 248px), 1fr))',
          alignItems: 'start',
          gap: 2,
        }}>
          {groups.map(({ title, IconComponent, items }) => (
            <Box key={title} sx={{
              bgcolor: 'background.paper', border: 1, borderColor: 'divider',
              borderRadius: 1.5, minWidth: 0,
            }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 1.75, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
                <Box sx={{
                  display: 'grid', placeItems: 'center', width: 34, height: 34, flexShrink: 0,
                  borderRadius: 1, bgcolor: 'background.default', color: 'text.primary',
                  '& svg': { width: 20, height: 20 },
                }}>
                  <IconComponent />
                </Box>
                <Typography variant="subtitle2" component="h2">{title}</Typography>
              </Box>

              <List component="div" sx={{ p: 0.75 }}>
                {items.map(item => (
                  <ListItemButton key={item.title} component="button" type="button" aria-label={item.title} onClick={handleSelect(item)}
                    sx={{
                      width: '100%', px: 1, py: 0.5, minHeight: 38, gap: 1,
                      '&:hover, &.Mui-focusVisible': { color: 'secondary.main', bgcolor: 'secondary.light' },
                    }}>
                    <ListItemIcon sx={{
                      minWidth: 21, color: 'text.secondary',
                      '& svg': { width: 18, height: 18 },
                    }}>
                      {item.icon}
                    </ListItemIcon>
                    <ListItemText primary={item.title} slotProps={{ primary: { variant: 'body2', component: 'span' } }} />
                    <ChevronRightIcon fontSize="inherit" sx={{ color: 'text.secondary' }} />
                  </ListItemButton>
                ))}
              </List>
            </Box>
          ))}
        </Box>
      </Box>
      {item && <FrezzerLoader />}
    </Box>
  );
}
