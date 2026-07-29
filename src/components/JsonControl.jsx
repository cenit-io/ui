import React, { useCallback, useEffect, useRef } from 'react';
import CodeMirrorControl from "./CodeMirrorControl";
import scriptLoader from 'react-async-script-loader';
import { interval, Subject } from "rxjs";
import { tap, debounce } from "rxjs/operators";
import { FormRootValue } from "../services/FormValue";
import { useFormContext } from "./FormContext";
import { useSpreadState } from "../common/hooks";
import { jsonControlResources } from "./jsonControlResources";
const customCSS = ['.CodeMirror-lint-marker-error { display: none }'];

const jsonStringify = value => JSON.stringify(value, null, 2);

function JsonControl({
  onChange,
  onError,
  value,
  isScriptLoaded,
  isScriptLoadSucceed,
  onScriptLoaded: _onScriptLoaded,
  ...otherProps
}) {

  const [state, setState] = useSpreadState({
    css: customCSS,
    errorDebounce: new Subject()
  });

  const { initialFormValue } = useFormContext();

  const valueProxy = useRef(new FormRootValue(''));
  const lazyJson = useRef(value.get());

  const error = useRef(null);

  const { css, errorDebounce, autoHeight } = state;

  useEffect(() => {
    const subscription = value.changed().subscribe(
      v => valueProxy.current.set(jsonStringify(v), true)
    );
    value.changed().next(value.get());
    return () => subscription.unsubscribe();
  }, [value]);

  useEffect(() => {
    const subscription = errorDebounce.pipe(
      debounce(() => interval(1500))
    ).subscribe(error => onError((error && [error]) || []));

    return () => subscription.unsubscribe();
  }, [errorDebounce, onError]);

  const check = useCallback(json => {
    const blank = json === '' || json === undefined || json === null;
    const errorBeforeChange = error.current;
    let v;
    try {
      v = JSON.parse(json);
      error.current = null;
    } catch (e) {
      error.current = blank ? null : e.message;
    }
    if (error.current) {
      clearCss();
      if (errorBeforeChange) {
        errorDebounce.next(error.current);
      } else {
        onError([error.current]);
      }
    } else {
      if (blank) {
        setState({ css: customCSS });
        v = null;
      } else {
        clearCss();
      }
      if (v === null || v === undefined) {
        const initialValue = value.valueFrom(initialFormValue);
        if (initialValue !== undefined && initialValue !== null) {
          value.set(null);
        } else {
          value.delete();
        }
        valueProxy.current.set(null);
      } else {
        value.set(v);
      }
      onChange(v);
      errorDebounce.next(null);
      onError([]);
    }
  }, [value, errorDebounce, onError, onChange, initialFormValue]);

  useEffect(() => {
    const subscription = valueProxy.current.changed().pipe(
      tap(json => lazyJson.current = json),
      debounce(() => interval(1500))
    ).subscribe(check);

    return () => subscription.unsubscribe();
  }, [check]);

  const clearCss = () => css?.length && setState({ css: null });
  const editorResources = jsonControlResources(isScriptLoaded, isScriptLoadSucceed);

  return (
    <CodeMirrorControl {...otherProps}
                       lineNumbers={true}
                       addons={editorResources.addons}
                       value={valueProxy.current}
                       gutters={editorResources.gutters}
                       lint={editorResources.lint}
                       foldGutter={true}
                       autoHeight={autoHeight}
                       viewportMargin={Infinity}
                       mime="application/json"
                       customCSS={css}
                       onBlur={() => check(lazyJson.current)} />
  );
}

export default scriptLoader(
  'https://unpkg.com/jshint@2.9.6/dist/jshint.js',
  'https://unpkg.com/jsonlint@1.6.3/web/jsonlint.js'
)(JsonControl);
