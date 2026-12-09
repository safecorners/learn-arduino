'use client';

import type { MeasureSpec, Param, Value, Values } from '@/lessons/types';
import { ENOUGH, judge, type MeasureRecord } from '@/lib/measure';
import { ParamControl } from './ParamPanel';

interface MeasureLogProps {
  spec: MeasureSpec;
  record: MeasureRecord;
  values: Values;
  /** 측정 기록 안에 놓는 값: 스케치에는 들어가지 않는 기준값 */
  params: readonly Param[];
  onChange(key: string, value: Value): void;
  onClear(): void;
}

/**
 * 측정 기록: 스케치가 시리얼로 보낸 값을 상황별로 모은 표예요.
 * 상황마다 읽은 횟수와 범위(최솟값 ~ 최댓값)를 보여 주고, 기준값이 두 범위 사이에 있는지 알려 줘요.
 */
export function MeasureLog({ spec, record, values, params, onChange, onClear }: MeasureLogProps) {
  const current = spec.row(values);
  const labelOf = (id: string) => spec.rows.find((row) => row.id === id)?.label ?? id;
  const empty = Object.keys(record).length === 0;

  return (
    <section className="measure" id="measure" aria-labelledby="measure-title">
      <div className="section-head">
        <h3 id="measure-title">측정 기록</h3>
        <button type="button" className="ghost" id="clear-measure" disabled={empty} onClick={onClear}>
          기록 지우기
        </button>
      </div>
      <table className="measure-table">
        <thead>
          <tr>
            <th scope="col">상황</th>
            <th scope="col">읽은 횟수</th>
            <th scope="col">범위</th>
          </tr>
        </thead>
        <tbody>
          {spec.rows.map(({ id, label }) => {
            const range = record[id];
            return (
              <tr key={id} data-row={id} className={id === current ? 'is-current' : undefined}>
                <th scope="row">
                  {label}
                  {id === current ? <span className="measure-now">지금</span> : null}
                </th>
                <td>
                  {range ? `${range.count}번` : '–'}
                  {range && range.count < ENOUGH ? <small>{ENOUGH}번 이상 읽어요</small> : null}
                </td>
                <td>{range ? `${range.min} ~ ${range.max}` : '–'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {current === null ? (
        <p className="measure-note" id="measure-hint">
          {spec.hint}
        </p>
      ) : null}
      {params.length ? (
        <div className="param-list measure-params">
          {params.map((param) => (
            <div key={param.key} className="param-row" data-param={param.key}>
              <ParamControl param={param} value={values[param.key]} onChange={onChange} />
            </div>
          ))}
        </div>
      ) : null}
      {spec.threshold ? (
        <Verdict
          record={record}
          between={spec.threshold.between}
          threshold={Number(values[spec.threshold.key])}
          labelOf={labelOf}
        />
      ) : null}
    </section>
  );
}

interface VerdictProps {
  record: MeasureRecord;
  between: [string, string];
  threshold: number;
  labelOf(id: string): string;
}

/** 기준값이 두 상황의 범위 사이에 있는지 */
function Verdict({ record, between, threshold, labelOf }: VerdictProps) {
  const verdict = judge(record, between, threshold);
  let text: string;
  if (verdict.kind === 'need') {
    const names = verdict.rows.map((row) => `"${labelOf(row)}"`).join('와 ');
    text = `${names}의 값을 ${ENOUGH}번 이상 읽으면, 기준값 ${threshold}이 두 범위 사이에 있는지 알려 줘요.`;
  } else if (verdict.kind === 'overlap') {
    text = `"${labelOf(between[0])}"와 "${labelOf(between[1])}"의 범위가 겹쳐요. 이 값으로는 둘을 가르는 기준값을 정할 수 없어요.`;
  } else if (verdict.kind === 'between') {
    text = `기준값 ${threshold}은 두 범위 사이에 있어요 (${verdict.low}보다 크고 ${verdict.high}보다 작아요).`;
  } else {
    text = `기준값 ${threshold}은 두 범위 사이에 있지 않아요. ${verdict.low}보다 크고 ${verdict.high}보다 작은 값을 골라 보세요.`;
  }
  return (
    <p className="measure-verdict" id="measure-verdict" data-kind={verdict.kind} aria-live="polite">
      {text}
    </p>
  );
}
