import type { Action, People, Phrase } from '../../packages/networking/social'
import type { Seat } from './room'

/** Relationships last for the party, including reconnect grace. Never key by mutable seat number. */
export class Relationships {
  friends = new Set<Seat>()
  incoming = new Set<Seat>()
  muted = new Set<Seat>()
  blocked = new Set<Seat>()
  private = false
  messages: { sender: Seat; text: Phrase }[] = []
  lastChat = 0
  forget(other: Seat) {
    for (const group of [this.friends, this.incoming, this.muted, this.blocked]) group.delete(other)
    this.messages = this.messages.filter((m) => m.sender !== other)
  }
  view(me: Seat, seats: Seat[]): People {
    const slots = (items: Set<Seat>) => Array.from(items, (s) => s.member.slot)
    return {
      friends: slots(this.friends),
      incoming: slots(this.incoming),
      outgoing: seats.filter((s) => s.social.incoming.has(me)).map((s) => s.member.slot),
      muted: slots(this.muted),
      blocked: slots(this.blocked),
      private: this.private,
      messages: this.messages.map((m) => ({ from: m.sender.member.name, text: m.text })),
    }
  }
  act(me: Seat, other: Seat, action: Action) {
    const peer = other.social
    if (action === 'privacy') {
      this.private = !this.private
      if (this.private) this.incoming.clear()
      return
    }
    if (me === other) return
    if (action === 'mute') {
      if (!this.muted.delete(other)) this.muted.add(other)
      return
    }
    if (action === 'request') {
      if (this.blocked.has(other) || peer.blocked.has(me) || this.friends.has(other)) return
      if (this.incoming.delete(other)) {
        this.friends.add(other)
        peer.friends.add(me)
      } else if (!peer.private) peer.incoming.add(me)
      return
    }
    this.incoming.delete(other)
    peer.incoming.delete(me)
    if (action === 'block' && !this.blocked.delete(other)) {
      this.blocked.add(other)
      this.messages = this.messages.filter((m) => m.sender !== other)
    }
    if (action !== 'decline') {
      this.friends.delete(other)
      peer.friends.delete(me)
    }
  }
  chat(sender: Seat, text: Phrase, seats: Seat[]) {
    if (Date.now() - this.lastChat < 700) return false
    this.lastChat = Date.now()
    for (const seat of seats) {
      const peer = seat.social
      if (peer.muted.has(sender) || peer.blocked.has(sender) || this.blocked.has(seat)) continue
      peer.messages.push({ sender, text })
      if (peer.messages.length > 5) peer.messages.shift()
    }
    return true
  }
}
