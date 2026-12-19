/** Questions of the category-pick tasks (stages 0–1); the generators return only the exercise id. */
import type { ExerciseId } from '../../domain/types';

const classifyPrompt: Partial<Record<ExerciseId, string>> = {
  'E0.1': 'Какой падеж отвечает на эти вопросы?',
  'E0.2': 'В каком падеже должно стоять слово в чешском предложении?',
  'E1.1': 'Какая это согласная?',
  'E1.2': 'На какую согласную кончается слово?',
  'E1.3': 'По какому образцу склоняется слово?',
  'E1.4': 'По какому образцу склоняется слово?',
  'E1.5': 'По какому образцу склоняется слово?',
};

export const tasks = {
  classifyPrompt,
  /** Label of the given genitive form in the vzor-choice tasks. */
  genitiveGiven: '2. pád:',
  /** A line of the mistakes list: the task description plus, for a category pick, its question. */
  mistakeText: (described: string, exercise: ExerciseId) => {
    const q = classifyPrompt[exercise];
    return q ? (described ? `${described} — ${q}` : q) : described;
  },
};
