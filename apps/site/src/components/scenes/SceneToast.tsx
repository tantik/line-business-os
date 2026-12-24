/** Notification card shared by every scene and the hero feed. */
export function SceneToast({
  show,
  from,
  text,
  done = false,
}: {
  show: boolean;
  from: string;
  text: string;
  done?: boolean;
}) {
  return (
    <div className={`toast${show ? ' is-shown' : ''}${done ? ' is-done' : ''}`}>
      <span className="toast__dot" aria-hidden="true">
        {done ? '✓' : ''}
      </span>
      <span className="toast__body">
        <span className="toast__from">{from}</span>
        <span className="toast__text">{text}</span>
      </span>
    </div>
  );
}
