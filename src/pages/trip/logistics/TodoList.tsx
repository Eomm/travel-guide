import { CalendarAddIcon } from '../../../components/icons.tsx'
import Markdown from '../../../components/Markdown.tsx'
import { useTrip } from '../../../data/trip-context.ts'
import { countDone, isDone, useTodoTicks } from '../../../data/todos.ts'
import { useI18n } from '../../../i18n/i18n.ts'
import { allDayEventUrl } from '../../../model/calendar.ts'
import { formatDate } from '../../../model/format.ts'
import { todayIn } from '../../../model/today.ts'
import type { Todo } from '../../../model/trip.gen.ts'
import styles from './TodoList.module.css'

/** The things to do before the trip, in the order of the file; ticking one saves it on this device. */
export default function TodoList({ todos, headingClassName }: { todos: Todo[]; headingClassName: string }) {
  const { slug, trip } = useTrip()
  const { lang, t } = useI18n()
  const { ticks, changed, toggle } = useTodoTicks(slug, todos)
  // before the trip you are at home: the device date, not the trip timezone
  const today = todayIn(Intl.DateTimeFormat().resolvedOptions().timeZone)
  const done = countDone(todos, ticks)

  return (
    <section id="todos" className={styles.section}>
      <h2 className={headingClassName}>
        {t('logistics.todos')}{' '}
        <span className={styles.count}>{t('logistics.todosCount', { done, total: todos.length })}</span>
      </h2>
      <ul className={styles.list}>
        {todos.map((todo) => {
          const checked = isDone(todo, ticks)
          const overdue = !checked && todo.due !== undefined && todo.due < today
          return (
            <li key={todo.id} id={`todo-${todo.id}`} className={checked ? `${styles.item} ${styles.done}` : styles.item}>
              <label className={styles.toggle}>
                <input type="checkbox" checked={checked} onChange={() => toggle(todo)} />
                <span className={styles.title}>{todo.title}</span>
              </label>
              {(todo.due || todo.outcome) && (
                <div className={styles.details}>
                  {todo.due && (
                    <p className={styles.dueRow}>
                      <span className={overdue ? `${styles.due} ${styles.overdue}` : styles.due}>
                        {t(overdue ? 'logistics.todoOverdue' : 'logistics.todoDue', { date: formatDate(todo.due, lang) })}
                      </span>
                      {!checked && (
                        <a className={styles.calendar} target="_blank" rel="noreferrer"
                          href={allDayEventUrl(todo.title, todo.due, [trip.trip.title, todo.outcome].filter(Boolean).join('\n\n'))}>
                          <CalendarAddIcon />
                          {t('logistics.todoCalendar')}
                        </a>
                      )}
                    </p>
                  )}
                  {todo.outcome && <Markdown className={styles.outcome} text={todo.outcome} />}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {changed && <p className={styles.hint}>{t('logistics.todosLocal')}</p>}
    </section>
  )
}
