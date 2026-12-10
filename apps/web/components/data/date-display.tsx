import { formatDate, formatTimestamp } from "@/lib/format/date";
import { NotAvailable } from "./not-available";

export function DateDisplay({ value }: { value: string | null | undefined }) {
  const text = formatDate(value);
  return text ? <time dateTime={value!} className="whitespace-nowrap">{text}</time> : <NotAvailable />;
}

export function TimestampDisplay({ value }: { value: string | null | undefined }) {
  const text = formatTimestamp(value);
  return text ? (
    <time dateTime={value!} title={value!} className="whitespace-nowrap">
      {text}
    </time>
  ) : (
    <NotAvailable />
  );
}
