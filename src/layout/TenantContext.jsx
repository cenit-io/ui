import React, { useContext, useEffect } from 'react';
import { useSpreadState } from "../common/hooks";
import API from "../services/ApiService";
import FrezzerLoader from "../components/FrezzerLoader";
import ConfigService from "../services/ConfigService";
import { Status } from "../common/Symbols";
import EmbeddedAppService from "../services/EnbeddedAppService";
import { defer, of, zip } from "rxjs";
import { catchError } from "rxjs/operators";
import session from "../util/session";

const TC = React.createContext({});

const getTenant = id => API.get('setup', 'account', id, {
  headers: { 'X-Template-Options': JSON.stringify({ viewport: '{id name read_only}' }) }
});

export function useTenantContext() {
  return useContext(TC);
}

export function useTenantReadOnly() {
  const [state] = useTenantContext();
  return state.tenant?.id !== state.permissionsTenantId || state.tenant?.read_only === true;
}

export default function TenantContext({ children }) {
  const [state, setState] = useSpreadState({
    loading: true,
    switchSudo: false
  });

  const { tenant, loading, switchSudo } = state;

  useEffect(() => {
    if (switchSudo) {
      setState({ loading: true });
      const subscription = API.get('setup', 'user', 'me', 'digest', 'switch_sudo').subscribe(
        user => {
          if (user[Status] === 200) {
            setState({ user, switchSudo: false, loading: false });
          } else {
            setState({ switchSudo: false, loading: false })
          }
        }
      );

      return () => subscription.unsubscribe();
    }
  }, [switchSudo]);

  useEffect(() => {
    let subscription;
    setState({ loading: true });
    if (tenant) {
      subscription = getTenant(tenant.id).pipe(
        catchError(() => of(null))
      ).subscribe(remote => {
        const permissionsTenantId = remote?.id === tenant.id && typeof remote.read_only === 'boolean' ? tenant.id : null;
        if (permissionsTenantId === null) remote = tenant;
        session.xTenantId = tenant.id;
        setState({ tenant: remote, permissionsTenantId, loading: false });
        ConfigService.update({ tenant_id: remote.id });
        EmbeddedAppService.refreshAll();
      });
    } else {
      subscription = zip(
        API.get('setup', 'user', 'me'),
        defer(() => {
          const tenantId = session.xTenantId;
          if (tenantId) return getTenant(tenantId);
          return of(null);
        })
      ).subscribe(([user, tenant]) => {
          if (user) {
            tenant = tenant || user.account
            setState({ user, tenant, loading: false });
            session.xTenantId = tenant.id;
            ConfigService.update({ tenant_id: tenant.id });
            EmbeddedAppService.refreshAll();
          }
        }
      );
    }
    return () => subscription.unsubscribe();
  }, [tenant?.id]);

  return (
    <TC.Provider value={[state, setState]}>
      {tenant && children}
      {loading && <FrezzerLoader backdropStyle={{ background: 'transparent' }} />}
    </TC.Provider>
  );
}

export function isSuperAdmin(user) {
  return user?.super_admin_enabled &&
    !!(user.roles || []).find(({ name }) => name === "super_admin");
}
