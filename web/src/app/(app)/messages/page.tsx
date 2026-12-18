"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Hash, Megaphone, Pin, Send, BarChart2, Plus, Clock, Link2, CheckCheck, X } from "lucide-react";
import { useStore, useMe } from "@/lib/data/store";
import { can } from "@/lib/domain/rbac";
import { userName } from "@/lib/data/derive";
import { Card, CardHeader, PageHeader, Button, Badge, Input, Modal, Field, Textarea, Select, Avatar, EmptyState, cx } from "@/components/ui";

const EMOJI = ["👍", "🙏", "🔥", "✅"];

export default function MessagesPage() {
  const s = useStore();
  const me = useMe()!;
  const params = useSearchParams();
  const router = useRouter();
  const chId = params.get("channel") ?? "ch-gen";
  const channel = s.channels.find((c) => c.id === chId) ?? s.channels[1];
  const [text, setText] = useState("");
  const [pollOpen, setPollOpen] = useState(false);
  const [annOpen, setAnnOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const msgs = useMemo(() => s.messages.filter((m) => m.channelId === channel.id).sort((a, b) => a.at - b.at), [s.messages, channel.id]);
  const polls = s.polls.filter((p) => p.channelId === channel.id);
  const pinned = msgs.filter((m) => m.pinned);
  const author = (id: string) => {
    const u = s.users.find((x) => x.id === id);
    const r = s.riders.find((x) => x.id === u?.riderId);
    return { name: u?.name ?? id, initials: r?.initials ?? (u?.name ?? "?").split(" ").map((p) => p[0]).join("").slice(0, 2), color: r?.color ?? "#171729" };
  };
  const canPost = can(me.role, "messages.post") && (!channel.official || me.role === "leader");

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs.length, channel.id]);

  return (
    <>
      <PageHeader
        title="Messages"
        sub="Team channels · in-transit encryption (TLS) and membership-based access in production"
        actions={
          can(me.role, "announcements.publish") ? (
            <Button icon={Megaphone} onClick={() => setAnnOpen(true)}>
              New announcement
            </Button>
          ) : undefined
        }
      />
      <div className="grid grid-cols-12 gap-6">
        <Card className="col-span-12 !p-4 lg:col-span-3">
          <ul className="space-y-0.5">
            {s.channels.map((c) => {
              const n = s.messages.filter((m) => m.channelId === c.id).length;
              return (
                <li key={c.id}>
                  <button
                    onClick={() => router.replace(`/messages?channel=${c.id}`, { scroll: false })}
                    className={cx("flex h-11 w-full items-center gap-2.5 rounded-[12px] px-3 text-left text-[14px] transition hover:bg-hover hover:text-brand", c.id === channel.id ? "bg-brand-tint font-semibold text-brand" : "text-ink-2")}
                  >
                    {c.official ? <Megaphone size={16} aria-hidden /> : <Hash size={16} aria-hidden />}
                    <span className="flex-1 truncate">{c.name}</span>
                    {n > 0 && <span className="tnum text-[12px] text-faint">{n}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card className="col-span-12 flex min-h-[620px] flex-col !p-0 lg:col-span-6">
          <div className="border-b border-line px-6 py-4">
            <div className="text-[17px] font-semibold">{channel.name}</div>
            <div className="text-[13px] text-muted">{channel.description}</div>
          </div>
          {pinned.length > 0 && (
            <div className="border-b border-line bg-brand-tint px-6 py-2.5 text-[13px]">
              <Pin size={13} className="mr-1.5 inline text-brand" />
              <strong>Pinned:</strong> {pinned[pinned.length - 1].text}
            </div>
          )}
          <div ref={listRef} className="thin-scroll flex-1 space-y-4 overflow-y-auto px-6 py-5" style={{ maxHeight: 520 }}>
            {channel.official &&
              s.announcements.map((a) => (
                <div key={a.id} className="rounded-[18px] bg-brand-soft p-4">
                  <div className="flex items-center gap-2">
                    <Megaphone size={16} className="text-brand" />
                    <span className="font-semibold">{a.title}</span>
                    {a.priority === "important" && <Badge tone="warn">important</Badge>}
                  </div>
                  <p className="mt-1 text-[14px]">{a.body}</p>
                  <div className="mt-2 flex items-center justify-between text-[12px] text-muted">
                    <span>
                      {userName(s, a.by)} · {new Date(a.at).toLocaleDateString("en-IN")} · acknowledged {a.acknowledgedBy.length}
                    </span>
                    {!a.acknowledgedBy.includes(me.id) && (
                      <Button size="sm" variant="soft" icon={CheckCheck} onClick={() => s.acknowledgeAnnouncement(a.id)}>
                        Acknowledge
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            {msgs.length === 0 && !channel.official && <EmptyState icon={Hash} title="No messages yet" text="Start the conversation for this channel." />}
            {msgs.map((m) => {
              const a = author(m.authorId);
              const mine = m.authorId === me.id;
              return (
                <div key={m.id} className="group flex gap-3">
                  <Avatar initials={a.initials} color={a.color} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="text-[14px] font-semibold">{mine ? "You" : a.name}</span>
                      <span className="tnum text-[11px] text-faint">{new Date(m.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span>
                      {m.sync === "pending" && (
                        <Badge tone="warn" icon={Clock}>
                          queued
                        </Badge>
                      )}
                      {m.pinned && <Pin size={12} className="text-brand" aria-label="Pinned" />}
                    </div>
                    <p className="whitespace-pre-wrap break-words text-[14px] text-ink-2">{m.text}</p>
                    {m.link && (
                      <Link href={m.link.kind === "day" ? `/itinerary?day=${m.link.id.replace("day", "")}` : "/route"} className="mt-1 inline-flex items-center gap-1 rounded-full bg-canvas-2 px-2.5 py-1 text-[12px] text-brand">
                        <Link2 size={12} /> {m.link.label}
                      </Link>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      {Object.entries(m.reactions)
                        .filter(([, v]) => v.length)
                        .map(([e, v]) => (
                          <button key={e} onClick={() => s.react(m.id, e)} className={cx("rounded-full border px-2 py-0.5 text-[12px]", v.includes(me.id) ? "border-brand bg-brand-soft" : "border-line")}>
                            {e} {v.length}
                          </button>
                        ))}
                      {can(me.role, "messages.post") && (
                        <span className="flex gap-0.5 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                          {EMOJI.map((e) => (
                            <button key={e} onClick={() => s.react(m.id, e)} className="rounded-full px-1.5 py-0.5 text-[13px] hover:bg-canvas-2" aria-label={`React ${e}`}>
                              {e}
                            </button>
                          ))}
                          {can(me.role, "announcements.publish") && (
                            <button onClick={() => s.togglePin(m.id)} className="rounded-full px-1.5 text-muted hover:bg-canvas-2 hover:text-brand" aria-label={m.pinned ? "Unpin" : "Pin"}>
                              <Pin size={13} />
                            </button>
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <form
            className="flex gap-2 border-t border-line p-4"
            onSubmit={(e) => {
              e.preventDefault();
              s.sendMessage(channel.id, text);
              setText("");
            }}
          >
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={canPost ? `Message ${channel.name}` : "Only the leader posts here"} disabled={!canPost} maxLength={2000} aria-label="Message" />
            <Button type="submit" size="lg" icon={Send} disabled={!canPost || !text.trim()} aria-label="Send">
              <span className="hidden sm:inline">Send</span>
            </Button>
          </form>
        </Card>

        <Card className="col-span-12 lg:col-span-3">
          <CardHeader
            title="Polls"
            action={
              can(me.role, "messages.post") && !channel.official ? (
                <Button size="sm" variant="soft" icon={Plus} onClick={() => setPollOpen(true)}>
                  New
                </Button>
              ) : undefined
            }
          />
          {polls.length === 0 ? (
            <p className="text-[14px] text-muted">No polls in this channel.</p>
          ) : (
            <ul className="space-y-4">
              {polls.map((p) => {
                const total = Object.keys(p.votes).length;
                return (
                  <li key={p.id} className="rounded-[18px] border border-line p-4">
                    <div className="flex items-start gap-2">
                      <BarChart2 size={16} className="mt-0.5 text-brand" />
                      <span className="text-[14px] font-semibold">{p.question}</span>
                    </div>
                    <div className="mt-3 space-y-2">
                      {p.options.map((o) => {
                        const n = Object.values(p.votes).filter((v) => v === o.id).length;
                        const mine = p.votes[me.id] === o.id;
                        return (
                          <button key={o.id} disabled={p.closed || !can(me.role, "messages.post")} onClick={() => s.vote(p.id, o.id)} className={cx("relative block w-full overflow-hidden rounded-[12px] border px-3 py-2 text-left text-[13px] transition", mine ? "border-brand" : "border-line hover:border-brand/50")}>
                            <span className="absolute inset-y-0 left-0 bg-brand-soft transition-[width] duration-500" style={{ width: `${total ? (n / total) * 100 : 0}%` }} />
                            <span className="relative flex justify-between">
                              <span>{o.label}</span>
                              <span className="tnum font-semibold">{n}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-3 flex items-center justify-between text-[12px] text-muted">
                      <span>{total} votes{p.closed ? " · closed" : ""}</span>
                      {!p.closed && can(me.role, "announcements.publish") && (
                        <Button size="sm" variant="ghost" onClick={() => s.closePollAndAnnounce(p.id)}>
                          Close & announce
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
      <PollModal open={pollOpen} onClose={() => setPollOpen(false)} channelId={channel.id} />
      <AnnouncementModal open={annOpen} onClose={() => setAnnOpen(false)} />
    </>
  );
}

function PollModal({ open, onClose, channelId }: { open: boolean; onClose: () => void; channelId: string }) {
  const create = useStore((s) => s.createPoll);
  const [q, setQ] = useState("");
  const [opts, setOpts] = useState(["", ""]);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create poll"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!q.trim() || opts.filter((o) => o.trim()).length < 2}
            onClick={() => {
              create(channelId, q, opts);
              setQ("");
              setOpts(["", ""]);
              onClose();
            }}
          >
            Create
          </Button>
        </>
      }
    >
      <Field label="Question">
        <Input value={q} onChange={(e) => setQ(e.target.value)} maxLength={140} />
      </Field>
      <div className="mt-4 space-y-2">
        {opts.map((o, i) => (
          <div key={i} className="flex gap-2">
            <Input value={o} onChange={(e) => setOpts(opts.map((x, k) => (k === i ? e.target.value : x)))} placeholder={`Option ${i + 1}`} maxLength={80} aria-label={`Option ${i + 1}`} />
            {opts.length > 2 && (
              <Button variant="ghost" onClick={() => setOpts(opts.filter((_, k) => k !== i))} aria-label="Remove option">
                <X size={16} />
              </Button>
            )}
          </div>
        ))}
        {opts.length < 6 && (
          <Button variant="soft" size="sm" icon={Plus} onClick={() => setOpts([...opts, ""])}>
            Add option
          </Button>
        )}
      </div>
    </Modal>
  );
}

function AnnouncementModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const publish = useStore((s) => s.publishAnnouncement);
  const [f, setF] = useState({ title: "", body: "", priority: "standard" as "standard" | "important" });
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New announcement"
      description="Posted to Official Announcements and sent as an in-app notification."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!f.title.trim()}
            onClick={() => {
              publish(f.title, f.body, f.priority);
              setF({ title: "", body: "", priority: "standard" });
              onClose();
            }}
          >
            Publish
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Title">
          <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={100} />
        </Field>
        <Field label="Message">
          <Textarea value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} maxLength={1000} />
        </Field>
        <Field label="Priority">
          <Select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as "standard" | "important" })}>
            <option value="standard">Standard</option>
            <option value="important">Important</option>
          </Select>
        </Field>
      </div>
    </Modal>
  );
}
