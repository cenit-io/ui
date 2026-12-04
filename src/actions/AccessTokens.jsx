import React, { useCallback, useEffect, useRef } from 'react';
import AccessTokensIcon from '@mui/icons-material/VpnKey';
import { useSpreadState } from "../common/hooks";
import LinearProgress from "@mui/material/LinearProgress";
import ActionRegistry, { ActionKind } from "./ActionRegistry";
import API from "../services/ApiService";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import TableContainer from "@mui/material/TableContainer";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableRow from "@mui/material/TableRow";
import TableCell from "@mui/material/TableCell";
import IconButton from "@mui/material/IconButton";
import DeleteIcon from "@mui/icons-material/Delete";
// import CopyIcon from "@mui/icons-material/ContentCopy";
import CopyIcon from '@mui/icons-material/FileCopyOutlined';
import ExpirationDateTimeViewer from "../viewers/ExpirationDateTimeViewer";
import copy from 'copy-to-clipboard';
import { useContainerContext } from "./ContainerContext";
import { defer, EMPTY, of, throwError } from "rxjs";
import { catchError, finalize, ignoreElements, map, tap, take } from "rxjs/operators";
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";
import FormEditor from "../components/FormEditor";
import { DataType } from "../services/DataTypeService";
import { Config } from "../common/Symbols";
import Alert from "@mui/material/Alert";
import RotateIcon from "@mui/icons-material/Autorenew";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import useSubscriptionBag from "../common/rx/useSubscriptionBag";
import { styled } from "@mui/material/styles";

const HeaderHeight = 8;

const StyledTableRow = styled(TableRow)(({ theme }) => ({
  '&:hover td:last-child, &:focus-within td:last-child': {
    background: theme.palette.background.paper
  },
  '&:nth-of-type(odd)': {
    backgroundColor: theme.palette.background.default,
    '&:hover td:last-child': {
      background: theme.palette.background.default
    }
  }
}));

const tableRowToneSx = {
  current: {
    '& td': {
      color: 'success.main',
      fontWeight: 600
    }
  },
  expired: {
    '& td': {
      color: 'error.main'
    }
  }
};

const AccessTokens = ({ dataType, record, height, width, docked }) => {
  const [state, setState] = useSpreadState();
  const subscriptionBag = useSubscriptionBag();
  const mutationPending = useRef(false);

  const [, setContainerState] = useContainerContext();

  const tokenFormDataType = useRef(DataType.from({
    name: 'Access Token',
    schema: {
      type: 'object',
      properties: {
        note: {
          type: 'string',
        },
        expires_in: {
          type: 'string',
          enum: [
            1, 24, 24 * 7, 24 * 30, 24 * 90, -1
          ].map(s => s.toString()),
          enumNames: [
            '1 hour', '1 day', '7 days', '30 days', '90 days', 'Custom'
          ]
        },
        expires_at: {
          type: 'string',
          format: 'date-time'
        }
      }
    },
    [Config]: {
      actions: {
        new: {
          seed: {
            expires_in: '720'
          }
        }
      },
      fields: {
        expires_in: {
          controlProps: {
            deleteDisabled: true
          }
        },
        expires_at: {
          controlProps: {
            deleteDisabled: true,
            minDate: new Date()
          }
        }
      },
      dynamicConfig: ({ expires_in }, state) => {
        if (state.expiration !== expires_in) {
          return {
            expiration: expires_in,
            expires_at: {
              hidden: expires_in !== '-1'
            }
          }
        }
      },
      orchestrator: ({ expires_in, expires_at }, state, value) => {
        if (state.expiration !== expires_in) {
          state.expiration = expires_in;
          let expiration_date = state.expiration_date = expires_at;
          if (expires_in !== '-1') {
            if (+expires_in > 0) {
              expiration_date = new Date(new Date().getTime() + 3600000 * +expires_in).toISOString();
            }
            state.expiration_date = expiration_date;
            value.propertyValue('expires_at').set(expiration_date, true);
          }
        } else if (state.expiration_date !== expires_at) {
          state.expiration_date = expires_at;
          state.expiration = '-1';
          value.propertyValue('expires_in').set(state.expiration, true);
        }
      }
    }
  }));

  const { tokens, tokenForm, rotatesId, issued, loadError, revokeId, busy, revokeError, issueError } = state;

  useEffect(() => {
    setContainerState({ breadcrumbActionName: "Tokens" });

    return () => {
      setContainerState({ breadcrumbActionName: null });
    };
  }, []);

  const loadTokens = useCallback(() => API.get('cenit', 'oauth_access_grant', record.id, 'digest', 'tokens').pipe(
    tap(result => {
      if (!Array.isArray(result)) throw new Error('Invalid token list');
      const rows = result.map(token => ({
        ...token,
        expires_at: token.expires_at ? Date.parse(token.expires_at) : null
      }));
      rows.sort((a, b) => (b.expires_at || 0) - (a.expires_at || 0));
      setState({ tokens: rows, loadError: false });
    })
  ), [record.id, setState]);

  useEffect(() => {
    const subscription = loadTokens().subscribe({ error: () => setState({ loadError: true }) });
    return () => subscription.unsubscribe();
  }, [loadTokens, setState]);

  if (loadError) {
    return <Alert severity="error">Could not load access tokens.</Alert>;
  }
  if (!tokens) {
    return <LinearProgress className="full-width" />;
  }

  const beginMutation = () => {
    if (mutationPending.current || issued) return false;
    mutationPending.current = true;
    setState({ busy: true });
    return true;
  };

  const endMutation = () => {
    mutationPending.current = false;
    setState({ busy: false });
  };

  const refreshConflict = () => loadTokens().pipe(map(() => null), catchError(() => of(null)));

  const revokeToken = () => {
    if (!beginMutation()) return;
    setState({ revokeError: null });
    const operation = API.delete('cenit', 'oauth_access_grant', record.id, 'digest', 'token', {
      id: revokeId,
      localConflict: true
    });
    const subscription = operation.pipe(
      take(1),
      catchError(error => {
        if (error.response?.status === 409) {
          setState({ revokeError: 'The token cannot be revoked in its current state.' });
          return refreshConflict().pipe(ignoreElements());
        }
        setState({ revokeError: 'Could not revoke the access token.' });
        return EMPTY;
      }),
      finalize(endMutation)
    ).subscribe(() => setState(current => ({
      tokens: current.tokens.filter(token => token.id !== revokeId),
      revokeId: null
    })));
    subscriptionBag.add('AccessTokens.revoke', subscription);
  };

  const newToken = (_, value) => defer(() => {
    if (!beginMutation()) return of(null);
    setState({ issueError: null });
    let { note, expires_in, expires_at } = value.get();
    expires_in = +expires_in;
    const token_span = expires_in === -1
      ? Math.floor((Date.parse(expires_at) - Date.now()) / 1000)
      : (expires_in || 720) * 3600;
    return API.post('cenit', 'oauth_access_grant', record.id, 'digest', 'token', { localConflict: true }, {
      token_span,
      note: note || '',
      ...(rotatesId ? { rotates_id: rotatesId } : {})
    }).pipe(
      tap(response => {
        if (!response?.access_token) {
          setState({ issueError: 'Could not issue the access token.' });
          return;
        }
        const newToken = { id: response.id, note, expires_at: Date.parse(response.expires_at) };
        setState(current => ({
          issued: response.access_token,
          tokens: [newToken, ...current.tokens.filter(token => token.id !== rotatesId)],
          tokenForm: false,
          rotatesId: null
        }));
      }),
      catchError(error => {
        if (error.response?.status !== 409) return throwError(() => error);
        setState({ issueError: 'The token cannot be rotated in its current state. Close this form and select an active token.' });
        // FormEditor clears its saving state when the operation emits.
        return refreshConflict();
      }),
      finalize(endMutation)
    );
  });

  const now = new Date();

  const tokensRows = tokens.map(({ id, note, expires_at, current }) => (
    <StyledTableRow key={id}
                    tabIndex={-1}
                    sx={{
                      ...(current ? tableRowToneSx.current : {}),
                      ...(expires_at && expires_at < now ? tableRowToneSx.expired : {})
                    }}>
      <TableCell sx={{ minWidth: theme => theme.spacing(20), width: '80%' }}>
        {note || '<no note>'}
      </TableCell>
      <TableCell>
        <ExpirationDateTimeViewer value={expires_at} emptyMessage="Never expires" />
      </TableCell>
      <TableCell sx={{
        position: 'sticky',
        right: 0,
        '& div': {
          display: 'flex',
          justifyContent: 'flex-end'
        }
      }}>
        <div>
          {!current && (
            <>
              <IconButton aria-label="Rotate token" disabled={busy || Boolean(issued)}
                          onClick={() => setState({ tokenForm: true, rotatesId: id, issueError: null })}>
                <RotateIcon />
              </IconButton>
              <IconButton aria-label="Revoke token" disabled={busy || Boolean(issued)} onClick={() => setState({ revokeId: id, revokeError: false })}>
                <DeleteIcon />
              </IconButton>
            </>
          )}
        </div>
      </TableCell>
    </StyledTableRow>
  ));

  const showTokenForm = tokenForm => () => {
    if (!mutationPending.current && !issued) setState({ tokenForm, rotatesId: null, issueError: null });
  };

  if (tokenForm) {
    return (
      <div className="relative">
        {rotatesId && <Alert severity="info">Issuing a replacement revokes the selected token.</Alert>}
        {issueError && <Alert severity="error">{issueError}</Alert>}
        <Button onClick={showTokenForm(false)} disabled={busy}>Cancel</Button>
        <FormEditor docked={docked}
                    dataType={tokenFormDataType.current}
                    value={{ expires_in: '720' }}
                    height={height}
                    submitIcon={<AccessTokensIcon component="svg" />}
                    onFormSubmit={newToken}
                    noJSON={true}
        />
      </div>
    );
  }

  const closeRevocation = () => {
    if (!mutationPending.current) setState({ revokeId: null, revokeError: false });
  };

  return (
    <div>
      <Dialog open={Boolean(revokeId)} onClose={closeRevocation}>
        <DialogTitle>Revoke access token?</DialogTitle>
        <DialogContent>
          Requests using this token will stop working.
          {revokeError && <Alert severity="error">{revokeError}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeRevocation} disabled={busy}>Cancel</Button>
          <Button onClick={revokeToken} disabled={busy}>Revoke</Button>
        </DialogActions>
      </Dialog>
      {issued && (
        <Alert severity="success" onClose={() => setState({ issued: null })}>
          Copy this access token now. It is shown only once.
          <Button startIcon={<CopyIcon />} onClick={() => copy(issued)}>Copy access token</Button>
        </Alert>
      )}
      <Box
           className="flex align-items-center"
           sx={{
             p: 1,
             boxShadow: '0 4px 8px 0 rgba(55, 71, 79, .3)',
             height: theme => theme.spacing(HeaderHeight),
             boxSizing: 'border-box'
           }}>
        <Typography variant="h6">
          <Chip label={tokens.length || 'none'} /> Access Tokens
        </Typography>
        <div className="grow-1" />
        <Button variant="outlined"
                color="primary"
                endIcon={<AccessTokensIcon />}
                onClick={showTokenForm(true)}
                disabled={busy || Boolean(issued)}>
          Create
        </Button>
      </Box>
      <TableContainer component={Paper} sx={{
        height: theme => `calc(${height} - ${theme.spacing(HeaderHeight)})`,
        width: `calc(${width})`
      }}>
        <Table>
          <TableBody>
            {tokensRows}
          </TableBody>
        </Table>
      </TableContainer>
    </div>
  );
};

export default ActionRegistry.register(AccessTokens, {
  kind: ActionKind.member,
  icon: AccessTokensIcon,
  title: 'Tokens',
  arity: 1,
  onlyFor: [
    { namespace: 'Cenit', name: 'OauthAccessGrant' }
  ]
});
