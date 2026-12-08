import { usePrices, type DayChoice } from '../lib/usePrices';
import { Segmented } from './ui';

export default function DayToggle({
  value,
  onChange,
  todayLabel = 'Resten af i dag',
}: {
  value: DayChoice;
  onChange: (value: DayChoice) => void;
  todayLabel?: string;
}) {
  const { tomorrow } = usePrices();
  return (
    <Segmented<DayChoice>
      label="Vælg dag"
      value={value === 'tomorrow' && !tomorrow ? 'today' : value}
      onChange={onChange}
      options={[
        { value: 'today', label: todayLabel },
        { value: 'tomorrow', label: tomorrow ? 'I morgen' : 'I morgen (kl. 13)', disabled: !tomorrow },
      ]}
    />
  );
}
