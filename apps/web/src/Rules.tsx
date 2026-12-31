import { BOT_LEVELS, RULE_OPTIONS, type BotLevel, type HouseRules } from '@sg-table-games/mahjong';
import { CLAIM_OPTIONS, TURN_OPTIONS, type Settings } from '@sg-table-games/server/settings';

const onOff = (v: boolean) => (v ? 'On' : 'Off');
const seconds = (ms: number | null) => (ms === null ? 'Off' : `${ms / 1000} seconds`);

const LEVELS: Record<BotLevel, string> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

/** The order they are shown in, with a label for each choice. */
const RULES: { [K in keyof HouseRules]: { name: string; label: (value: HouseRules[K]) => string } } = {
  minTai: { name: 'Minimum tai', label: String },
  taiLimit: { name: 'Maximum tai', label: String },
  shooterPaysAll: { name: 'Shooter pays all', label: onOff },
  instantPayouts: { name: 'Instant payouts', label: onOff },
  concealedHandTai: { name: 'Men qing (门清), concealed hand', label: (n) => (n ? `${n} extra tai` : 'Off') },
  winds: { name: 'Game length', label: (n) => (n === 1 ? 'One wind' : `${n} winds`) },
  startingPoints: { name: 'Starting points', label: (n) => n.toLocaleString('en') },
};

type Key = keyof HouseRules | 'turn' | 'claim' | 'bots';
interface Row { key: Key; name: string; value: unknown; options: readonly unknown[]; label: (v: never) => string; change: (v: never) => Settings }

/** Every setting with this table's choice. The guide explains each. */
export function rowsFor(s: Settings): Row[] {
  const rules = (Object.keys(RULES) as (keyof HouseRules)[]).map((key) => ({
    key, ...RULES[key], value: s.rules[key], options: RULE_OPTIONS[key], change: (v: never) => ({ ...s, rules: { ...s.rules, [key]: v } }),
  }));
  return [
    ...rules,
    { key: 'turn', name: 'Your turn', value: s.turn, options: TURN_OPTIONS, label: seconds, change: (turn: never) => ({ ...s, turn }) },
    { key: 'claim', name: 'Take tile', value: s.claim, options: CLAIM_OPTIONS, label: seconds, change: (claim: never) => ({ ...s, claim }) },
    { key: 'bots', name: 'Bots', value: s.bots, options: BOT_LEVELS, label: (level: BotLevel) => LEVELS[level], change: (bots: never) => ({ ...s, bots }) },
  ];
}

/** The house rules, and who made the tile sounds. Without `change` the rules can only be read. */
export function Rules({ settings, change }: { settings: Settings; change?: (s: Settings) => void }) {
  return (
    <dl className="rules">
      {rowsFor(settings).map((row) => {
        const { name, value, options } = row;
        const label = row.label as (v: unknown) => string;
        const id = name.replace(/\W+/g, '-');
        return (
          <div key={name}>
            <dt id={id}>{name}</dt>
            <dd>
              {change ? (
                <select
                  aria-labelledby={id}
                  value={options.indexOf(value)}
                  onChange={(e) => change((row.change as (v: unknown) => Settings)(options[Number(e.target.value)]))}
                >
                  {options.map((o, i) => <option key={i} value={i}>{label(o)}</option>)}
                </select>
              ) : label(value)}
            </dd>
          </div>
        );
      })}
      <div className="credit">
        <dt>Tile sounds</dt>
        <dd lang="ja">みんなの創作支援サイトTスタ/T-STUDIO</dd>
      </div>
    </dl>
  );
}
