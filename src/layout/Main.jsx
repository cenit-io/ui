import React, { useEffect } from 'react';
import { Box, useMediaQuery } from "@mui/material";
import AppBar, { appBarHeight } from './AppBar';
import Navigation, { collapsedNavigationWidth, navigationWidth } from "./Navigation";
import { useTheme } from '@mui/material/styles';
import Drawer from "../components/Drawer";
import Tabs from "./Tabs";
import ConfigService from "../services/ConfigService";
import Subjects, { NavSubject } from "../services/subject";
import { delay } from "rxjs/operators";
import MainContext, { useMainContext } from "./MainContext";
import TenantContext from "./TenantContext";
import localStorage from '../util/localStorage';

function MainLayout() {
  const [mainContextState, setMainContextState] = useMainContext();

  const currentTheme = useTheme();
  const xs = useMediaQuery(currentTheme.breakpoints.down('sm'));

  const { docked, mobileNavigationOpen } = mainContextState;

  useEffect(() => {
    const subscription = NavSubject.pipe(
      delay(3000)
    ).subscribe(
      key => {
        const sub = Subjects[key];
        if (sub) {
          let navigation = [...(ConfigService.state().navigation || [])];
          let notFound = true;
          navigation.forEach(
            e => {
              if (e.key === key) {
                notFound = false;
                e.hits = (e.hits || 0) - navigation.length;
              } else {
                e.hits = (e.hits || 0) + 1;
              }
            }
          );
          if (notFound) {
            const sort = [...navigation];
            sort.sort((s1, s2) => (s1.hits || 0) - (s2.hits || 0));
            sort.splice(10, navigation.length - 10);
            navigation = navigation.filter(s => sort.find(({ key }) => key === s.key));
            navigation.push({ key, hits: 0 });
          }
          ConfigService.update({ navigation });
        }
      }
    );
    return () => subscription.unsubscribe();
  }, []);

  let navKey;
  if (xs) {
    navKey = `nav_${ConfigService.state().tenant_id}`;
  }

  const switchNavigation = () => {
    if (xs) {
      setMainContextState({ mobileNavigationOpen: !mobileNavigationOpen });
      return;
    }

    localStorage.set('docked', String(!docked));
    setMainContextState({ docked: !docked });
  };

  const frameInset = xs ? '0px' : currentTheme.spacing(1);
  const frameHeight = `100dvh - ${frameInset} - ${frameInset}`;
  const navWidth = xs ? '0px' : (docked ? navigationWidth(currentTheme) : collapsedNavigationWidth(currentTheme));
  const workspaceLeft = xs ? navWidth : `calc(${navWidth} + ${frameInset})`;
  const tabsWidth = `100vw - ${frameInset} - ${frameInset} - ${workspaceLeft}`;

  let navigationUI = <Navigation key={navKey}
    xs={xs}
    frameHeight={frameHeight}
    onToggle={switchNavigation} />;

  if (xs) {
    navigationUI = (
      <Drawer open={Boolean(mobileNavigationOpen)} onClose={switchNavigation}>
        {navigationUI}
      </Drawer>
    );
  }

  return (
    <Box sx={{ p: frameInset, bgcolor: 'grey.200' }}>
      <Box sx={{ position: 'relative', display: 'flow-root' }}>
        <Box
          sx={{
            position: 'relative',
            display: 'flex',
            height: `calc(${frameHeight} - ${appBarHeight(currentTheme)})`,
            mt: appBarHeight(currentTheme),
          }}>
          <Box
            sx={{
              order: 1,
              minWidth: 0,
              width: `calc(${tabsWidth})`,
              ml: docked ? frameInset : workspaceLeft,
              bgcolor: 'background.paper',
              overflow: 'hidden',
              borderRadius: { xs: 0, sm: '0 0 12px 12px' },
            }}>
            <Tabs docked={docked}
              frameHeight={frameHeight}
              width={tabsWidth} />
          </Box>
          {navigationUI}
        </Box>
        <AppBar onToggle={switchNavigation} navWidth={workspaceLeft} />
      </Box>
    </Box>
  );
}

export default function Main() {
  return (
    <MainContext>
      <TenantContext>
        <MainLayout />
      </TenantContext>
    </MainContext>
  );
}
