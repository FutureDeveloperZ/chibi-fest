import type { OnlineSession, Room } from '../../../../packages/networking'
import { phrases } from '../../../../packages/networking/social'
export function PartyFeed({ room, session }: { room: Room; session?: OnlineSession }) {
  const s = room.social
  return (
    <section className="feed">
      <h2>Party friends</h2>
      <button onClick={() => session?.social('privacy', room.self)}>
        Friend requests • {s.private ? 'Off' : 'On'}
      </button>
      {room.players
        .filter((p) => p.slot !== room.self)
        .map(({ name, slot }) => {
          const friend = s.friends.includes(slot),
            pending = s.incoming.includes(slot),
            blocked = s.blocked.includes(slot)
          return (
            <div className="line" key={slot}>
              <strong>{name}</strong>
              {!blocked && (
                <>
                  <button
                    disabled={s.outgoing.includes(slot)}
                    onClick={() => session?.social(friend ? 'remove' : 'request', slot)}
                  >
                    {friend
                      ? 'Unfriend'
                      : pending
                        ? 'Accept'
                        : s.outgoing.includes(slot)
                          ? 'Sent'
                          : 'Add friend'}
                  </button>
                  {pending && <button onClick={() => session?.social('decline', slot)}>Decline</button>}
                  <button onClick={() => session?.social('mute', slot)}>
                    {s.muted.includes(slot) ? 'Unmute' : 'Mute'}
                  </button>
                </>
              )}
              <button onClick={() => session?.social('block', slot)}>
                {blocked ? 'Unblock' : 'Block'}
              </button>
            </div>
          )
        })}
      <h2>Quick chat</h2>
      <div aria-live="polite">
        {s.messages.map((m, i) => (
          <p key={i}>
            <b>{m.from}</b> · {m.text}
          </p>
        ))}
      </div>
      {phrases.map((text) => (
        <button key={text} onClick={() => session?.chat(text)}>
          {text}
        </button>
      ))}
    </section>
  )
}
