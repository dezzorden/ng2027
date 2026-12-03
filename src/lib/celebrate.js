// Общее событие «ура!»: работу сохранили или раскраску закончили.
// Слоники прыгают от радости, в небе — салют.
export const CELEBRATE = 'celebrate';

export const celebrate = () => window.dispatchEvent(new Event(CELEBRATE));
