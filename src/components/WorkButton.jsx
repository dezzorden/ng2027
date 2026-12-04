import { ElephantHead, LOOKS } from './Elephant.jsx';

export const WORK_URL = 'https://portal.redelephant.ru';

/** «Пойти поработать» — после сохранения работы ведёт на портал (в новой вкладке, сайт остаётся открытым). */
export default function WorkButton() {
  return (
    <a className="btn work-btn" href={WORK_URL} target="_blank" rel="noopener noreferrer">
      <svg viewBox="-30 -26 60 50" aria-hidden>
        <ElephantHead scarf="#e63946" look={LOOKS[0]} />
      </svg>
      Пойти поработать
    </a>
  );
}
