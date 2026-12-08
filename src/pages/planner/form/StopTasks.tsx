import { PlusIcon, TrashIcon } from '../../../components/icons.tsx'
import { useI18n } from '../../../i18n/i18n.ts'
import { setField } from '../../../model/edit.ts'
import type { Task } from '../../../model/trip.gen.ts'
import { usePlanner } from '../../../planner/planner.ts'
import { fieldId } from './fields.ts'
import { IssueList, NumberField, Row, TextField } from './Fields.tsx'
import PriceForField from './PriceForField.tsx'
import styles from './Fields.module.css'

interface Props {
  /** Issue path of the list, e.g. `days[0].stops[1].tasks`. */
  path: string
  value: Task[] | undefined
  onChange: (value: Task[] | undefined) => void
}

/** The tasks of a stop: small things to do there (buy an IC card, get a SIM), with an optional price. */
export default function StopTasks({ path, value = [], onChange }: Props) {
  const { t } = useI18n()
  const { trip } = usePlanner()
  const change = (index: number, task: Task) => onChange(value.map((current, i) => (i === index ? task : current)))
  const remove = (index: number) => {
    const next = value.filter((_, i) => i !== index)
    onChange(next.length ? next : undefined)
  }

  return (
    <fieldset id={fieldId(path)} tabIndex={-1} className={styles.group}>
      <legend className={styles.legend}>{t('planner.task.legend')}</legend>
      <p className={styles.hint}>{t('planner.hint.tasks')}</p>
      {value.map((task, i) => {
        const at = (key: string) => `${path}[${i}].${key}`
        const set = <K extends keyof Task>(key: K) => (v: Task[K] | undefined) => change(i, setField(task, key, v))
        return (
          <div key={i} id={fieldId(`${path}[${i}]`)} tabIndex={-1} className={styles.item}>
            <IssueList path={`${path}[${i}]`} />
            <TextField path={at('title')} label={t('planner.task.title')} required value={task.title} onChange={set('title')} />
            <Row>
              <NumberField path={at('price')} label={t('planner.task.price', { currency: trip.trip.currency })}
                value={task.price} onChange={set('price')} />
              <PriceForField path={at('priceFor')} value={task.priceFor} onChange={set('priceFor')} />
            </Row>
            <TextField path={at('url')} type="url" label={t('planner.task.url')} placeholder="https://" value={task.url}
              onChange={set('url')} />
            <TextField path={at('notes')} label={t('planner.task.notes')} hint={t('planner.hint.markdown')} rows={2}
              value={task.notes} onChange={set('notes')} />
            <button type="button" className={styles.remove} onClick={() => remove(i)}>
              <TrashIcon />
              {t('planner.task.remove')}
            </button>
          </div>
        )
      })}
      <button type="button" className={styles.add} onClick={() => onChange([...value, { title: '' }])}>
        <PlusIcon />
        {t('planner.task.add')}
      </button>
    </fieldset>
  )
}
