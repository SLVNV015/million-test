export class DigitDpContainsCounter {
  private readonly pattern: string;
  private readonly m: number;
  private readonly pi: number[];
  private readonly nextState: number[][];
  private upper = "";
  private memo = new Map<string, number>();

  constructor(pattern: string) {
    this.pattern = pattern;
    this.m = pattern.length;
    this.pi = this.buildPrefixFunction(pattern);
    this.nextState = this.buildAutomaton(pattern, this.pi);
  }

  // Подсчитывает количество чисел от 1 до n, содержащих заданный паттерн
  countUpTo(n: number): number {
    if (n <= 0) return 0;

    if (this.pattern.length === 0) {
      return n;
    }

    this.upper = String(n);
    this.memo.clear();
    return this.dp(0, 0, true, false);
  }

  // Динамическое программирование с мемоизацией для подсчета чисел
  // pos - текущая позиция в числе
  // state - текущее состояние автомата KMP (сколько символов паттерна уже совпало)
  // tight - ограничение на максимальное значение текущей цифры (если true, то не больше upper[pos])
  // started - началось ли число (нужно для пропуска ведущих нулей)
  private dp(
    pos: number,
    state: number,
    tight: boolean,
    started: boolean,
  ): number {
    // Базовый случай: достигли конца числа
    // Число подходит, если оно началось и паттерн полностью совпал
    if (pos === this.upper.length) {
      return started && state === this.m ? 1 : 0;
    }

    // Ключ для мемоизации (кешируем только нетесные состояния)
    const key = `${pos}|${state}|${tight ? 1 : 0}|${started ? 1 : 0}`;
    if (!tight) {
      const cached = this.memo.get(key);
      if (cached !== undefined) return cached;
    }

    // Определяем максимальную цифру, которую можно поставить на текущую позицию
    const limit = tight ? Number(this.upper[pos]) : 9;
    let total = 0;

    // Перебираем все возможные цифры от 0 до limit
    for (let d = 0; d <= limit; d++) {
      const nextTight = tight && d === limit;
      const nextStarted = started || d !== 0;

      let ns = state;

      // Если число уже началось, переходим в новое состояние автомата
      // Ведущие нули не влияют на matching паттерна
      if (nextStarted) {
        ns = this.nextState[state][d];
      }

      total += this.dp(pos + 1, ns, nextTight, nextStarted);
    }

    // Кешируем результат для нетесных состояний
    if (!tight) {
      this.memo.set(key, total);
    }

    return total;
  }

  // Строит функцию отказов (failure function) для алгоритма KMP
  // pi[i] = длина наибольшего собственного префикса pattern[0..i], который также является суффиксом
  private buildPrefixFunction(s: string): number[] {
    const pi = new Array(s.length).fill(0);

    for (let i = 1; i < s.length; i++) {
      let j = pi[i - 1];
      while (j > 0 && s[i] !== s[j]) {
        j = pi[j - 1];
      }
      if (s[i] === s[j]) j++;
      pi[i] = j;
    }

    return pi;
  }

  // Строит автомат переходов на основе KMP
  // go[state][digit] = следующее состояние при добавлении цифры digit в текущем состоянии state
  // Состояние m означает, что паттерн полностью найден (absorbing state)
  private buildAutomaton(pattern: string, pi: number[]): number[][] {
    const m = pattern.length;
    const go: number[][] = Array.from({ length: m + 1 }, () =>
      new Array(10).fill(0),
    );

    for (let state = 0; state <= m; state++) {
      for (let d = 0; d <= 9; d++) {
        if (state === m) {
          // Если паттерн уже найден, остаемся в финальном состоянии
          go[state][d] = m;
          continue;
        }

        const ch = String(d);
        let j = state;

        // Используем функцию отказов для поиска следующего состояния
        while (j > 0 && pattern[j] !== ch) {
          j = pi[j - 1];
        }

        if (pattern[j] === ch) j++;

        // Если совпали все символы паттерна, переходим в финальное состояние
        go[state][d] = j === m ? m : j;
      }
    }

    return go;
  }
}
