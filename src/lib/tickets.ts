import source from "../../Ответы на билеты.md?raw";
import { renderMarkdown } from "./markdown";

export const topics = [
  { title: "Логика высказываний", range: [1, 5], color: "violet" },
  { title: "Логика предикатов", range: [6, 10], color: "blue" },
  { title: "Машины Тьюринга", range: [11, 13], color: "amber" },
  { title: "Рекурсивные функции", range: [14, 21], color: "green" },
] as const;

const shortTitles = [
  "Язык высказываний",
  "Аналитические таблицы",
  "Корректность исчисления высказываний",
  "Полнота исчисления высказываний",
  "Допустимые правила",
  "Язык предикатов",
  "Таблицы предикатов",
  "Корректность исчисления предикатов",
  "Полнота исчисления предикатов",
  "Две стратегии таблиц",
  "Машины Тьюринга",
  "Кодировка и универсальность",
  "Самоприменимость и остановка",
  "Примитивная рекурсия",
  "Минимизация, ЧРФ и ОРФ",
  "Разрешимость и перечислимость",
  "Перечислимость ПРФ и ЧРФ",
  "ОРФ, не являющаяся ПРФ",
  "Неперечислимость ОРФ",
  "Неразрешимость определения ОРФ",
  "ЧРФ без ОРФ-доопределения",
];

export interface Ticket {
  id: number;
  title: string;
  shortTitle: string;
  topic: number;
  difficulty: "easy" | "medium" | "hard";
  markdown: string;
  html: string;
}

export const tickets: Ticket[] = Array.from(
  source.matchAll(
    /^## Билет (\d+)\. (.+)\r?\n([\s\S]*?)(?=^## Билет \d+\.|$(?![\s\S]))/gm,
  ),
  (match) => {
    const id = Number(match[1]);
    const markdown = match[3].trim();
    return {
      id,
      title: match[2].trim(),
      shortTitle: shortTitles[id - 1],
      topic: topics.findIndex(
        (topic) => id >= topic.range[0] && id <= topic.range[1],
      ),
      difficulty: [4, 8, 9, 13, 17, 19, 20, 21].includes(id)
        ? "hard"
        : [3, 5, 10, 12, 16, 18].includes(id)
          ? "medium"
          : "easy",
      markdown,
      html: renderMarkdown(markdown),
    };
  },
);

export const difficultyNames = {
  easy: "Базовый",
  medium: "Средний",
  hard: "Сложный",
};
