import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { Maximize2, Minimize2, Pause, Play, RotateCcw, Users, Volume2, VolumeX, Target, Clock, Flame } from 'lucide-react';
import { api, errMsg } from '../lib/api';
import { connectSocket } from '../lib/socket';
import { useFetch } from '../lib/hooks';
import { Avatar, Badge, EmptyState, Field, PageHeader, ProgressBar, StatCard } from '../components/ui';
import { cx, fmtDateTime, localDay } from '../lib/utils';
import { useAuth } from '../context/AuthContext';

type Mode = 'FOCUS' | 'SHORT_BREAK' | 'LONG_BREAK';
const MODE_LABEL: Record<Mode, string> = { FOCUS: 'Focus', SHORT_BREAK: 'Short break', LONG_BREAK: 'Long break' };
const MESSAGES = [
  'Brilliant focus! Every session compounds. 🌱', 'You showed up and did the work. That is what matters. 💪', 'One more block closer to your goal. Keep going! 🚀',
  'Deep work done. Stretch, sip some water, and be proud. 💧', 'Consistency beats intensity, and you just proved it. ✨',
];

/** Ambient sound generated with the Web Audio API (no audio files to license or host). */
function useAmbient() {
  const ctxRef = useRef<AudioContext | null>(null);
  const nodes = useRef<{ src: AudioBufferSourceNode; gain: GainNode; lfo?: OscillatorNode } | null>(null);
  const [sound, setSound] = useState<'off' | 'rain' | 'brown' | 'ocean'>('off');
  const [volume, setVolume] = useState(0.4);

  const stop = useCallback(() => { try { nodes.current?.src.stop(); nodes.current?.lfo?.stop(); } catch { /* already stopped */ } nodes.current = null; }, []);
  useEffect(() => () => { stop(); ctxRef.current?.close(); }, [stop]);

  useEffect(() => {
    stop();
    if (sound === 'off') return;
    const ctx = (ctxRef.current ||= new (window.AudioContext || (window as any).webkitAudioContext)());
    ctx.resume();
    const len = ctx.sampleRate * 4; const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (sound === 'rain') d[i] = w; else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const gain = ctx.createGain(); gain.gain.value = volume;
    let node: AudioNode = src; let lfo: OscillatorNode | undefined;
    if (sound === 'rain') { const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000; src.connect(hp); hp.connect(lp); node = lp; }
    if (sound === 'ocean') { lfo = ctx.createOscillator(); lfo.frequency.value = 0.1; const depth = ctx.createGain(); depth.gain.value = volume * 0.6; lfo.connect(depth); depth.connect(gain.gain); lfo.start(); }
    node === src ? src.connect(gain) : node.connect(gain);
    gain.connect(ctx.destination); src.start();
    nodes.current = { src, gain, lfo };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sound, stop]);
  useEffect(() => { if (nodes.current) nodes.current.gain.gain.value = volume; }, [volume]);
  return { sound, setSound, volume, setVolume };
}

export default function FocusRoom() {
  const { user } = useAuth();
  const root = useRef<HTMLDivElement>(null);
  const [durations, setDurations] = useState({ FOCUS: 25, SHORT_BREAK: 5, LONG_BREAK: 15 });
  const [mode, setMode] = useState<Mode>('FOCUS');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const endsAt = useRef<number>(0);
  const [completedFocus, setCompletedFocus] = useState(0);
  const [subjectId, setSubjectId] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [room, setRoom] = useState<any[]>([]);
  const [inRoom, setInRoom] = useState(false);
  const ambient = useAmbient();

  const summary = useFetch<any>('/study/summary', { day: localDay() });
  const history = useFetch<any[]>('/study/sessions', { limit: 12 });
  const subjects = useFetch<any[]>('/study/subjects');
  const goalMinutes = summary.data?.today.goalMinutes ?? 120;
  const todayMinutes = summary.data?.today.minutes ?? 0;

  const total = durations[mode] * 60;
  const reset = useCallback((m: Mode = mode) => { setRunning(false); setSecondsLeft(durations[m] * 60); }, [mode, durations]);
  const switchMode = (m: Mode) => { setMode(m); setRunning(false); setSecondsLeft(durations[m] * 60); };

  const finish = useCallback(async () => {
    setRunning(false);
    beep();
    try {
      await api('/study/sessions', { method: 'POST', body: { kind: mode, minutes: durations[mode], completed: true, subjectId: mode === 'FOCUS' && subjectId ? subjectId : undefined, day: localDay() } });
      summary.reload(); history.reload();
    } catch (e) { toast.error(errMsg(e)); }
    if (mode === 'FOCUS') {
      const n = completedFocus + 1; setCompletedFocus(n);
      setDone(MESSAGES[Math.floor(Math.random() * MESSAGES.length)]);
      const next: Mode = n % 4 === 0 ? 'LONG_BREAK' : 'SHORT_BREAK';
      setMode(next); setSecondsLeft(durations[next] * 60);
    } else { setMode('FOCUS'); setSecondsLeft(durations.FOCUS * 60); toast('Break over. Ready for the next session?', { icon: '⏱️' }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, durations, subjectId, completedFocus]);

  // wall-clock based countdown: stays accurate even if the tab is throttled in the background
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => { const left = Math.max(0, Math.round((endsAt.current - Date.now()) / 1000)); setSecondsLeft(left); if (left <= 0) finish(); }, 250);
    return () => clearInterval(t);
  }, [running, finish]);
  useEffect(() => { document.title = running ? `${fmt(secondsLeft)} · ${MODE_LABEL[mode]}` : 'Focus Room'; return () => { document.title = 'OpenShelf'; }; }, [running, secondsLeft, mode]);

  const toggle = () => { if (!running) endsAt.current = Date.now() + secondsLeft * 1000; setRunning(!running); };
  const setLen = (m: Mode, v: number) => { const n = Math.max(1, Math.min(180, v || 1)); setDurations((d) => ({ ...d, [m]: n })); if (m === mode && !running) setSecondsLeft(n * 60); };

  // fullscreen
  useEffect(() => { const h = () => setFullscreen(!!document.fullscreenElement); document.addEventListener('fullscreenchange', h); return () => document.removeEventListener('fullscreenchange', h); }, []);
  const toggleFs = () => { if (document.fullscreenElement) document.exitFullscreen(); else root.current?.requestFullscreen().catch(() => toast.error('Full-screen is not available in this browser')); };

  // shared study room (Socket.IO presence)
  useEffect(() => {
    const s = connectSocket();
    const onState = (members: any[]) => setRoom(members);
    s.on('room:state', onState);
    return () => { s.off('room:state', onState); s.emit('room:leave'); };
  }, []);
  useEffect(() => { if (inRoom) connectSocket().emit('room:status', { status: running ? (mode === 'FOCUS' ? 'focusing' : 'break') : 'idle', subject: subjects.data?.find((s) => s.id === subjectId)?.name, endsAt: running ? endsAt.current : null }); }, [inRoom, running, mode, subjectId, subjects.data]);
  const joinRoom = () => { connectSocket().emit('room:join'); setInRoom(true); };
  const leaveRoom = () => { connectSocket().emit('room:leave'); setInRoom(false); setRoom([]); };

  const pct = useMemo(() => 100 - (secondsLeft / total) * 100, [secondsLeft, total]);
  const R = 120, C = 2 * Math.PI * R;
  const tone = mode === 'FOCUS' ? 'stroke-royal-500' : 'stroke-turq-400';

  return (
    <div ref={root} className={cx(fullscreen && 'overflow-y-auto bg-lavender-50 p-6 dark:bg-navy-950')}>
      {!fullscreen && <PageHeader title="Focus Room" subtitle="A distraction-free Pomodoro space. Sessions are saved to your study tracker." />}
      {!fullscreen && <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Focused today" value={`${todayMinutes} min`} icon={<Clock className="h-5 w-5" />} hint={`Goal ${goalMinutes} min`} />
        <StatCard tone="turq" label="Total focused hours" value={summary.data?.totals.hours ?? '–'} icon={<Target className="h-5 w-5" />} />
        <StatCard tone="amber" label="Current streak" value={`${summary.data?.totals.streak ?? 0} days`} icon={<Flame className="h-5 w-5" />} />
      </div>}
      <div className={cx('grid gap-6', !fullscreen && 'lg:grid-cols-3')}>
        <div className={cx('card relative flex flex-col items-center p-6 sm:p-10', !fullscreen && 'lg:col-span-2', fullscreen && 'mx-auto w-full max-w-xl')}>
          <div className="mb-6 inline-flex rounded-xl bg-lavender-100 p-1 dark:bg-white/5">{(Object.keys(MODE_LABEL) as Mode[]).map((m) => <button key={m} onClick={() => switchMode(m)} className={cx('rounded-lg px-3 py-1.5 text-sm font-semibold transition', mode === m ? 'bg-white text-royal-700 shadow-soft dark:bg-navy-700 dark:text-white' : 'text-slate-500')}>{MODE_LABEL[m]}</button>)}</div>
          <div className="relative grid h-72 w-72 place-items-center">
            <svg viewBox="0 0 280 280" className="absolute inset-0 -rotate-90"><circle cx="140" cy="140" r={R} className="fill-none stroke-slate-100 dark:stroke-white/10" strokeWidth="12" /><circle cx="140" cy="140" r={R} className={cx('fill-none transition-[stroke-dashoffset] duration-300', tone)} strokeWidth="12" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C - (C * pct) / 100} /></svg>
            <div className="text-center"><div className="font-display text-6xl font-extrabold tabular-nums text-navy-900 dark:text-white" aria-live="off">{fmt(secondsLeft)}</div><div className="mt-1 text-sm font-semibold text-slate-500">{MODE_LABEL[mode]}{mode === 'FOCUS' && completedFocus > 0 ? ` · session ${completedFocus + 1}` : ''}</div></div>
          </div>
          <div className="mt-6 flex items-center gap-3">
            <button className="btn-primary !px-8 !py-3" onClick={toggle}>{running ? <><Pause className="h-4 w-4" />Pause</> : <><Play className="h-4 w-4" />{secondsLeft < total ? 'Resume' : 'Start'}</>}</button>
            <button className="btn-secondary !py-3" onClick={() => reset()}><RotateCcw className="h-4 w-4" />Reset</button>
            <button className="btn-ghost !py-3" onClick={toggleFs} aria-label="Toggle full-screen focus mode">{fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}</button>
          </div>
          <div className="mt-6 w-full max-w-sm"><div className="mb-1 flex justify-between text-xs text-slate-500"><span>Daily focus goal</span><span>{todayMinutes}/{goalMinutes} min</span></div><ProgressBar value={Math.round((todayMinutes / goalMinutes) * 100)} tone="turq" /></div>
          <AnimatePresence>{done && <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-6 w-full max-w-sm rounded-2xl bg-gradient-to-br from-royal-500 to-navy-700 p-4 text-center text-white shadow-glow"><div className="font-bold">Session complete! 🎉</div><p className="mt-1 text-sm text-royal-100">{done}</p><button className="mt-3 text-xs underline" onClick={() => setDone(null)}>Dismiss</button></motion.div>}</AnimatePresence>
        </div>

        {!fullscreen && <div className="space-y-6">
          <div className="card space-y-4 p-5">
            <h3 className="font-bold">Session settings</h3>
            <div className="grid grid-cols-3 gap-2">{(Object.keys(MODE_LABEL) as Mode[]).map((m) => <Field key={m} label={MODE_LABEL[m].split(' ')[0] + (m === 'FOCUS' ? '' : ' brk')}><input type="number" min={1} max={180} className="input" value={durations[m]} onChange={(e) => setLen(m, Number(e.target.value))} /></Field>)}</div>
            <Field label="Studying (optional)"><select className="input" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}><option value="">No subject</option>{subjects.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
            <div><label className="label">Ambient sound</label><div className="grid grid-cols-4 gap-1.5">{(['off', 'rain', 'brown', 'ocean'] as const).map((s) => <button key={s} onClick={() => ambient.setSound(s)} className={cx('rounded-lg border px-2 py-1.5 text-xs font-semibold capitalize transition', ambient.sound === s ? 'border-royal-500 bg-royal-50 text-royal-700 dark:bg-royal-500/20 dark:text-royal-200' : 'border-slate-200 dark:border-white/10')}>{s === 'brown' ? 'Brown' : s}</button>)}</div>
              <div className="mt-3 flex items-center gap-2">{ambient.sound === 'off' ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-royal-500" />}<input type="range" min={0} max={1} step={0.05} value={ambient.volume} onChange={(e) => ambient.setVolume(Number(e.target.value))} className="w-full accent-royal-500" aria-label="Ambient volume" /></div></div>
          </div>
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between"><h3 className="flex items-center gap-2 font-bold"><Users className="h-4 w-4 text-royal-500" />Shared study room</h3>{inRoom ? <button className="btn-secondary btn-sm" onClick={leaveRoom}>Leave</button> : <button className="btn-primary btn-sm" onClick={joinRoom}>Join</button>}</div>
            {!inRoom ? <p className="text-sm text-slate-500">Study alongside other members and see who is focusing right now. Only your name, photo and status are shared.</p>
              : room.length === 0 ? <p className="text-sm text-slate-500">Connecting…</p>
              : <ul className="space-y-2">{room.map((m, i) => <li key={i} className="flex items-center gap-3"><Avatar name={m.name} src={m.avatarUrl} size={30} /><div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{m.name}{m.userId === user?.id && ' (you)'}</div>{m.subject && <div className="truncate text-xs text-slate-500">{m.subject}</div>}</div><span className={cx('badge', m.status === 'focusing' ? 'bg-royal-100 text-royal-700 dark:bg-royal-500/20 dark:text-royal-300' : m.status === 'break' ? 'bg-turq-300/40 text-teal-800 dark:text-turq-300' : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300')}>{m.status === 'focusing' ? '🔥 Focusing' : m.status === 'break' ? '☕ Break' : 'Idle'}</span></li>)}</ul>}
          </div>
        </div>}
      </div>
      {!fullscreen && <div className="card mt-6 p-5"><h3 className="mb-3 font-bold">Session history</h3>
        {history.data?.length ? <div className="table-wrap"><table><thead><tr><th>When</th><th>Type</th><th>Subject</th><th>Minutes</th></tr></thead><tbody>{history.data.map((s) => <tr key={s.id}><td>{fmtDateTime(s.startedAt)}</td><td><Badge status={s.kind === 'FOCUS' ? 'ACTIVE' : 'RECEIVED'}>{MODE_LABEL[s.kind as Mode]}</Badge></td><td>{s.subject?.name || '—'}</td><td className="font-semibold">{s.minutes}</td></tr>)}</tbody></table></div>
          : <EmptyState title="No sessions yet" text="Complete your first 25-minute focus session and it will show up here." />}</div>}
    </div>
  );
}
const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** Short completion chime via WebAudio (no audio asset needed). */
function beep() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)(); const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.15, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);
    o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 1.2); setTimeout(() => ctx.close(), 1500);
  } catch { /* audio blocked */ }
}
