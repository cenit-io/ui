import React, { useRef, useEffect } from 'react';
import {
  ClickAwayListener,
  InputBase,
  LinearProgress,
  List,
  ListItem,
  ListItemText,
  Paper,
  TextField,
  Box
} from "@mui/material";
import Random from "../util/Random";
import '../common/FlexBox.css';
import { switchMap, delay } from "rxjs/operators";
import { of } from "rxjs";
import Pagination from '@mui/material/Pagination';
import Skeleton from '@mui/material/Skeleton';
import clsx from "clsx";
import { useSpreadState } from "../common/hooks";
import zzip from "../util/zzip";

function RefPicker({
  text, label, inputLabel, disabled, inputClasses, inputSx, readOnly, placeholder, dataType,
  onPick, anchor, baseSelector, additionalViewportProps
}) {

  const [state, setState] = useSpreadState({
    query: null,
    page: 1,
    total_pages: 0,
    queryOpts: {},
    key: Random.string()
  });

  const ref = useRef(null);

  const stateText = state.text;

  const { query, items, key, loading, itemsQuery, index, page, total_pages } = state;

  useEffect(() => {
    if (text !== state.text) {
      setState({ text, key: Random.string() });
    }
  }, [text, stateText]);

  useEffect(() => setState({ page: 1 }), [query]);

  useEffect(() => {
    if (query !== null) {
      setState({ loading: true });
      const subscription = dataType.titleViewport(...(additionalViewportProps || [])).pipe(
        delay(700),
        switchMap(viewport => dataType.find({
          query, viewport, page, selector: baseSelector, include_id: true
        })),
        switchMap(
          ({ items, total_pages }) => {
            if (items) {
              setState({ total_pages });
              return zzip(of(items), dataType.polymorphicTitlesFor(...items));
            } else {
              setState({ items, loading: false, itemsQuery: query, total_pages: 0 });
              return of([null, null]);
            }
          }
        )
      ).subscribe(([items, titles]) => {
        if (items && titles) {
          items = titles.map((title, itemIndex) => ({
            record: items[itemIndex],
            title
          }));
          setState({ items, loading: false, itemsQuery: query });
        }
      }
      );

      return () => subscription.unsubscribe();
    }
  }, [dataType, query, page]);

  const activate = activated => () => {
    if (activated && text !== null) {
      ref.current.value = '';
      setState({ query: '', index: 0 });
    } else {
      setState({ query: null, key: Random.string(), itemsQuery: null, items: [], total_pages: 1 });
    }
  };

  const handleChange = e => setState({ query: e.target.value });

  const pick = itemIndex => {
    const item = items[itemIndex];
    onPick(item);
    activate(false)();
  };

  const handleKeyDown = (e) => {
    let handled = true;
    switch (e.keyCode) {
      case 13:
        pick(index);
        break;
      case 27:
        activate(false)();
        break;
      case 38:
        setState(prev => ({ index: Math.max(0, prev.index - 1) }));
        break;
      case 40:
        setState(prev => ({ index: Math.min(prev.items.length - 1, prev.index + 1) }));
        break;
      default:
        handled = false;
    }
    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleClickAway = e => {
    if (ref.current !== e.target) {
      activate(false)();
    }
  };

  const handleFocus = () => !readOnly && setTimeout(activate(true), 500);

  const handlePageChange = (_, page) => setState({ page });

  let list;
  if (query !== null && items) {
    if (items.length > 0) {
      const skeleton = (loading && <Skeleton variant="text" />) || null;
      list = items.map(
        (item, itemIndex) => (
          <ListItem key={item.record.id} button onClick={() => pick(itemIndex)}
            selected={itemIndex === index}>
            <ListItemText primary={(!loading && item.title) || null}>
              {skeleton}
            </ListItemText>
          </ListItem>
        )
      );
    } else if (loading) {
      list = (
        <ListItem>
          <ListItemText primary={`Looking for options...`} />
        </ListItem>
      );
    } else {
      if (itemsQuery) {
        list = (
          <ListItem>
            <ListItemText primary={`No results for '${itemsQuery}'`} />
          </ListItem>
        );
      } else {
        list = (
          <ListItem>
            <ListItemText primary={`No options`} />
          </ListItem>
        );
      }
    }
    let pagination;
    if (total_pages > 1) {
      pagination = (
        <Box className={clsx('flex justify-content-center')}
          sx={{
            p: 1,
            background: theme => theme.palette.background.default
          }}>
          <Pagination count={total_pages}
            page={page}
            disabled={loading}
            onChange={handlePageChange}
            size="small"
            color="primary" />
        </Box>
      );
    }
    list = (
      <ClickAwayListener onClickAway={handleClickAway}>
        <Paper
          sx={{
            minWidth: theme => theme.spacing(20),
            position: 'absolute',
            top: 'calc(100% + 6px)',
            backgroundColor: 'background.paper',
            border: 1,
            borderColor: 'divider',
            zIndex: 5,
            ...(anchor === 'right' ? { right: 0 } : { left: 0 }),
          }}
        >
          <List component="nav">
            {list}
          </List>
          {pagination}
        </Paper>
      </ClickAwayListener>
    );
  }

  const inputProps = {
    inputProps: { ref, readOnly: Boolean(readOnly), 'aria-label': inputLabel },
    editable: String(query !== null),
    onFocus: handleFocus,
    onChange: handleChange,
    label: label,
    placeholder: placeholder || label,
    defaultValue: query !== null ? query : (text || ''),
    onKeyDown: handleKeyDown,
    disabled: disabled
  };

  let input;
  if (inputClasses || inputSx) {
    input = <InputBase key={key} {...inputProps} classes={inputClasses} sx={{ ...inputSx, flexGrow: 1 }} style={{ flexGrow: 1 }} />;
  } else {
    input = <TextField key={key} {...inputProps} style={{ flexGrow: 1 }} />;
  }

  return (
    <div className={clsx('flex relative grow-1 column')}>
      {input}
      {(loading || text === null) && <LinearProgress />}
      {list}
    </div>
  );
}

export default RefPicker;
