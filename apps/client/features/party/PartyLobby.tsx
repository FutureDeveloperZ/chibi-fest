import {
  Check,
  ChevronRight,
  Copy,
  Crown,
  Globe2,
  KeyRound,
  LogOut,
  MessageCircle,
  Users,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { versionedAsset } from '../../../../packages/assets/version'
import type { OnlineSession, RequestRoom } from '../../../../packages/networking'
import { rules } from '../../../../packages/simulation/types'
import type { LobbyProps } from '../lobby/Lobby'
import { Art, getChar } from '../lobby/menu'
import { PartyFeed } from './PartyFeed'

type PartyProps = LobbyProps & {
  code: string
  enter: (v: string) => void
  join: (kind: RequestRoom['kind']) => void
  session?: OnlineSession
}

export function PartyLobby({
  session,
  p,
  patch,
  room,
  code,
  enter,
  go,
  status,
  join,
  ready,
  leave,
}: PartyProps) {
  const [chat, show] = useState(false)
  const [notice, say] = useState('')
  const me = room?.players.find((m) => m.slot === room.self)
  const busy = status === 'Connecting…' || status === 'Reconnecting…'
  const rule = rules[room?.mode ?? p.mode]
  const url = room ? location.origin + location.pathname + '?room=' + encodeURIComponent(room.code) : ''
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      say('Invite copied')
    } catch {
      say('Share room code ' + room!.code)
    }
  }
  return (
    <main className="party-lobby">
      <div className="party-header">
        <h1>{room ? (room.public ? 'Public party' : 'Private party') : 'Party'}</h1>
        <button title="Close party panel" aria-label="Close party panel" onClick={() => go('Play')}>
          <X />
        </button>
      </div>
      <div className="party-scroll">
        {room ? (
          <>
            <h2>
              {rule.name} · <span className="room-code">{room.code}</span>
            </h2>
            <div className="party-data">
              <span>{rule.maps[room.map]}</span>
              <button onClick={copy}>
                <Copy />
                Copy invite
              </button>
            </div>
            <p role="status" className="copy-status">
              {status === 'Connected' ? notice : status}
            </p>
            <div className="party-navigation">
              <button aria-pressed={!chat} onClick={() => show(false)}>
                <Users />
                Squad · {room.players.length}
              </button>
              <button aria-pressed={chat} onClick={() => show(true)}>
                <MessageCircle />
                Chat & friends{room.social.incoming.length > 0 && <b>{room.social.incoming.length}</b>}
              </button>
            </div>
            {chat ? (
              <PartyFeed room={room} session={session} />
            ) : (
              <>
                <div className="members">
                  {room.players.map((m) => (
                    <div key={m.slot} className="member-line">
                      <img src={versionedAsset(getChar(m.character).portrait)} alt="" />
                      <div>
                        <b>
                          {m.name}
                          {room.leader === m.slot && <Crown aria-label="Leader" fill="currentColor" />}
                        </b>
                        <span>{getChar(m.character).name}</span>
                      </div>
                      <span className={m.ready && m.connected ? 'ready' : 'waiting'}>
                        {!m.connected ? (
                          'Away'
                        ) : m.ready ? (
                          <>
                            <Check />
                            Ready
                          </>
                        ) : (
                          'Not ready'
                        )}
                      </span>
                    </div>
                  ))}
                </div>
                <p>
                  {room.players.length === 1
                    ? 'Share the invite or room code to bring in another player.'
                    : 'The match starts when everyone is ready.'}
                </p>
              </>
            )}
          </>
        ) : (
          <>
            <p className="party-status" role="status">
              {status === 'Local play' ? 'Choose a mode and map, or enter a room code.' : status}
            </p>
            <button className="choice" onClick={() => go('Discover')}>
              <Art mode={p.mode}>
                <small>
                  Change mode <ChevronRight />
                </small>
                <strong>{rule.name}</strong>
              </Art>
            </button>
            <label className="room-map">
              Map{' '}
              <select value={p.map} onChange={(e) => patch({ map: +e.target.value })}>
                {rule.maps.map((n, i) => (
                  <option key={n} value={i}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <div className="party-types">
              <button disabled={busy} onClick={() => join('create')}>
                <KeyRound />
                Private room
              </button>
              <button disabled={busy} onClick={() => join('public')}>
                <Globe2 />
                Find a party
              </button>
            </div>
            <form
              className="enter-room"
              onSubmit={(e) => {
                e.preventDefault()
                if (code && !busy) join('join')
              }}
            >
              <label>
                Join with code
                <input
                  value={code}
                  autoCapitalize="characters"
                  placeholder="Room code"
                  maxLength={10}
                  onChange={(e) => enter(e.target.value.trim().toUpperCase())}
                />
              </label>
              <button disabled={!code || busy} type="submit">
                Join
                <ChevronRight />
              </button>
            </form>
          </>
        )}
      </div>
      {room && (
        <div className="party-actions">
          <button onClick={leave}>
            <LogOut />
            Leave
          </button>
          <button className="primary" disabled={busy} onClick={ready}>
            {me?.ready ? 'Unready' : 'Ready up'}
            <ChevronRight />
          </button>
        </div>
      )}
    </main>
  )
}
