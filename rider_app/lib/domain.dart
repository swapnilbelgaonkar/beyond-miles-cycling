// Core rules shared with the web portal (ported from web/src/lib/domain).
// Distances in km, times in epoch milliseconds (UTC), money in integer paise.
import 'dart:math' as math;

// ---------------------------------------------------------------- geo
class LatLng {
  final double lat, lng;
  const LatLng(this.lat, this.lng);
}

const _earthKm = 6371.0088;
double _rad(double d) => d * math.pi / 180;

double haversineKm(LatLng a, LatLng b) {
  final dLat = _rad(b.lat - a.lat), dLng = _rad(b.lng - a.lng);
  final s1 = math.sin(dLat / 2), s2 = math.sin(dLng / 2);
  final h = s1 * s1 + math.cos(_rad(a.lat)) * math.cos(_rad(b.lat)) * s2 * s2;
  return 2 * _earthKm * math.asin(math.min(1.0, math.sqrt(h)));
}

List<double> cumulativeKm(List<LatLng> path) {
  final out = <double>[0];
  for (var i = 1; i < path.length; i++) {
    out.add(out[i - 1] + haversineKm(path[i - 1], path[i]));
  }
  return out;
}

LatLng pointAlong(List<LatLng> path, double km) {
  if (path.isEmpty) throw ArgumentError('pointAlong: empty path');
  if (path.length == 1 || km <= 0) return path.first;
  final cum = cumulativeKm(path);
  if (km >= cum.last) return path.last;
  var i = 1;
  while (cum[i] < km) {
    i++;
  }
  final seg = cum[i] - cum[i - 1];
  final t = seg == 0 ? 0.0 : (km - cum[i - 1]) / seg;
  return LatLng(
    path[i - 1].lat + (path[i].lat - path[i - 1].lat) * t,
    path[i - 1].lng + (path[i].lng - path[i - 1].lng) * t,
  );
}

// ---------------------------------------------------------------- tracking
class GpsSample {
  final double lat, lng, accuracyM;
  final int t;
  const GpsSample(this.lat, this.lng, this.t, this.accuracyM);
  LatLng get pos => LatLng(lat, lng);
}

enum RejectReason { poorAccuracy, duplicate, outOfOrder, implausibleSpeed }

class ValidatedTrack {
  final List<GpsSample> accepted;
  final Map<RejectReason, int> rejected;
  ValidatedTrack(this.accepted, this.rejected);
  int get rejectedCount => rejected.values.fold(0, (a, b) => a + b);
}

/// Raw samples are never changed; rejected ones are counted with a reason.
ValidatedTrack validateTrack(List<GpsSample> samples,
    {double maxAccuracyM = 50, double maxSpeedKmh = 90}) {
  final ok = <GpsSample>[];
  final bad = <RejectReason, int>{};
  void reject(RejectReason r) => bad[r] = (bad[r] ?? 0) + 1;
  for (final s in samples) {
    if (s.accuracyM > maxAccuracyM) {
      reject(RejectReason.poorAccuracy);
      continue;
    }
    if (ok.isNotEmpty) {
      final p = ok.last;
      if (s.t == p.t) {
        reject(RejectReason.duplicate);
        continue;
      }
      if (s.t < p.t) {
        reject(RejectReason.outOfOrder);
        continue;
      }
      final kmh = haversineKm(p.pos, s.pos) / ((s.t - p.t) / 3600000);
      if (kmh > maxSpeedKmh) {
        reject(RejectReason.implausibleSpeed);
        continue;
      }
    }
    ok.add(s);
  }
  return ValidatedTrack(ok, bad);
}

class RideStats {
  final double distanceKm, maxKmh;
  final int movingMs, elapsedMs, gaps;
  const RideStats(this.distanceKm, this.movingMs, this.elapsedMs, this.maxKmh, this.gaps);
  double get avgMovingKmh => movingMs > 0 ? distanceKm / (movingMs / 3600000) : 0;
}

/// Gaps longer than [gapMs] are reported, never filled with invented distance.
RideStats rideStats(List<GpsSample> s, {double movingKmh = 3, int gapMs = 300000}) {
  var dist = 0.0, maxKmh = 0.0;
  var moving = 0, gaps = 0;
  for (var i = 1; i < s.length; i++) {
    final dt = s[i].t - s[i - 1].t;
    if (dt <= 0) continue;
    if (dt > gapMs) {
      gaps++;
      continue;
    }
    final d = haversineKm(s[i - 1].pos, s[i].pos);
    final kmh = d / (dt / 3600000);
    if (kmh >= movingKmh) {
      dist += d;
      moving += dt;
      maxKmh = math.max(maxKmh, kmh);
    }
  }
  final elapsed = s.length > 1 ? s.last.t - s.first.t : 0;
  return RideStats(dist, moving, elapsed, maxKmh, gaps);
}

enum Freshness { live, recent, stale, unknown }

/// A position is only "live" when fresh. Old positions are never called live.
Freshness freshness(int? lastUpdate, int now, {int liveMs = 90000, int recentMs = 600000}) {
  if (lastUpdate == null) return Freshness.unknown;
  final age = now - lastUpdate;
  if (age <= liveMs) return Freshness.live;
  if (age <= recentMs) return Freshness.recent;
  return Freshness.stale;
}

String formatAge(int ms) {
  final s = math.max(0, ms) ~/ 1000;
  if (s < 60) return '${s}s ago';
  final m = s ~/ 60;
  if (m < 60) return '$m min ago';
  final h = m ~/ 60;
  if (h < 24) return '$h h ${m % 60} min ago';
  return '${h ~/ 24} d ago';
}

String formatDuration(int ms) {
  final m = ms ~/ 60000;
  return '${m ~/ 60}h ${(m % 60).toString().padLeft(2, '0')}m';
}

// ---------------------------------------------------------------- milestones
class BadgeDef {
  final String id, name, description;
  final double? km;
  const BadgeDef(this.id, this.name, this.km, this.description);
}

const badges = <BadgeDef>[
  BadgeDef('first-pedal', 'First Pedal', 10, 'First 10 km ridden'),
  BadgeDef('momentum', 'Momentum', 50, '50 km ridden'),
  BadgeDef('century', 'Century Rider', 100, '100 km ridden'),
  BadgeDef('explorer', 'Explorer', 250, '250 km ridden'),
  BadgeDef('endurance', 'Endurance', 500, '500 km ridden'),
  BadgeDef('trailblazer', 'Trailblazer', 1000, '1,000 km ridden'),
  BadgeDef('long-rider', 'Long Rider', 1500, '1,500 km ridden'),
  BadgeDef('limitless', 'Limitless', 2000, '2,000 km ridden'),
  BadgeDef('beyond-boundaries', 'Beyond Boundaries', null, 'International border crossing'),
  BadgeDef('journey-completed', 'Journey Completed', null, 'Final destination reached'),
];

String achievementKey(String riderId, String badgeId) => 'bm-2027:$riderId:$badgeId';

/// Only NEW awards. A key that already exists is never awarded again.
List<String> newDistanceAwards(String riderId, double km, Set<String> existing) => [
      for (final b in badges)
        if (b.km != null && km >= b.km! && !existing.contains(achievementKey(riderId, b.id))) b.id
    ];

BadgeDef? nextBadge(double km) {
  final c = badges.where((b) => b.km != null && b.km! > km).toList()
    ..sort((a, b) => a.km!.compareTo(b.km!));
  return c.isEmpty ? null : c.first;
}

/// Team progress is never the sum of riders' distances. Majority rule:
/// the distance at least half the team (rounded up) has reached.
double teamRouteProgressKm(List<double> progress, {bool majority = true}) {
  if (progress.isEmpty) return 0;
  final s = [...progress]..sort((a, b) => b.compareTo(a));
  if (!majority) return s.last;
  return s[(s.length / 2).ceil() - 1];
}

// ---------------------------------------------------------------- money
int toMinor(String major) {
  final s = major.trim();
  if (!RegExp(r'^\d+(\.\d{1,2})?$').hasMatch(s)) {
    throw FormatException('Enter an amount like 450 or 450.50');
  }
  final parts = s.split('.');
  final frac = parts.length > 1 ? (parts[1] + '00').substring(0, 2) : '00';
  return int.parse(parts[0]) * 100 + int.parse(frac);
}

String formatMinor(int minor) {
  final neg = minor < 0;
  final abs = minor.abs();
  final whole = (abs ~/ 100).toString();
  String grouped;
  if (whole.length <= 3) {
    grouped = whole;
  } else {
    final last3 = whole.substring(whole.length - 3);
    var rest = whole.substring(0, whole.length - 3);
    final groups = <String>[];
    while (rest.length > 2) {
      groups.insert(0, rest.substring(rest.length - 2));
      rest = rest.substring(0, rest.length - 2);
    }
    if (rest.isNotEmpty) groups.insert(0, rest);
    grouped = '${groups.join(',')},$last3';
  }
  return '${neg ? '-' : ''}₹$grouped.${(abs % 100).toString().padLeft(2, '0')}';
}

/// Equal split; leftover paise go one each to participants in sorted-id order.
/// The shares always add up exactly to the total.
Map<String, int> equalShares(int total, List<String> participants) {
  if (total <= 0) throw ArgumentError('Amount must be greater than zero.');
  if (participants.isEmpty) throw ArgumentError('Select at least one participant.');
  final base = total ~/ participants.length;
  var rem = total - base * participants.length;
  final out = <String, int>{};
  for (final p in [...participants]..sort()) {
    out[p] = base + (rem > 0 ? 1 : 0);
    if (rem > 0) rem--;
  }
  return out;
}

class Transfer {
  final String from, to;
  final int amountMinor;
  const Transfer(this.from, this.to, this.amountMinor);
}

/// Net balance per member: positive = others owe them, negative = they owe.
Map<String, int> netBalances(
    List<String> members, List<({String payer, int amount, Map<String, int> shares})> expenses, List<Transfer> payments) {
  final net = {for (final m in members) m: 0};
  for (final e in expenses) {
    final sum = e.shares.values.fold(0, (a, b) => a + b);
    if (sum != e.amount) throw StateError('Expense shares do not equal the total.');
    net[e.payer] = (net[e.payer] ?? 0) + e.amount;
    e.shares.forEach((m, v) => net[m] = (net[m] ?? 0) - v);
  }
  for (final p in payments) {
    net[p.from] = (net[p.from] ?? 0) + p.amountMinor;
    net[p.to] = (net[p.to] ?? 0) - p.amountMinor;
  }
  return net;
}

List<Transfer> settlementPlan(Map<String, int> net) {
  final debt = [for (final e in net.entries) if (e.value < 0) [e.key, -e.value]];
  final cred = [for (final e in net.entries) if (e.value > 0) [e.key, e.value]];
  int cmp(List a, List b) {
    final c = (b[1] as int).compareTo(a[1] as int);
    return c != 0 ? c : (a[0] as String).compareTo(b[0] as String);
  }

  debt.sort(cmp);
  cred.sort(cmp);
  final out = <Transfer>[];
  var i = 0, j = 0;
  while (i < debt.length && j < cred.length) {
    final x = math.min(debt[i][1] as int, cred[j][1] as int);
    if (x > 0) out.add(Transfer(debt[i][0] as String, cred[j][0] as String, x));
    debt[i][1] = (debt[i][1] as int) - x;
    cred[j][1] = (cred[j][1] as int) - x;
    if (debt[i][1] == 0) i++;
    if (cred[j][1] == 0) j++;
  }
  return out;
}

// ---------------------------------------------------------------- safety
enum SosStatus {
  created('Created on this phone'),
  pendingTransmission('Waiting for network'),
  sentToServer('Sent to server'),
  delivered('Delivered to leader'),
  acknowledged('Acknowledged by leader'),
  assistanceInProgress('Help on the way'),
  resolved('Resolved'),
  cancelled('Cancelled'),
  failed('Sending failed');

  final String label;
  const SosStatus(this.label);
}

const _sosNext = <SosStatus, List<SosStatus>>{
  SosStatus.created: [SosStatus.pendingTransmission, SosStatus.cancelled],
  SosStatus.pendingTransmission: [SosStatus.sentToServer, SosStatus.failed, SosStatus.cancelled],
  SosStatus.sentToServer: [SosStatus.delivered, SosStatus.acknowledged, SosStatus.cancelled],
  SosStatus.delivered: [SosStatus.acknowledged, SosStatus.cancelled],
  SosStatus.acknowledged: [SosStatus.assistanceInProgress, SosStatus.resolved, SosStatus.cancelled],
  SosStatus.assistanceInProgress: [SosStatus.resolved],
  SosStatus.resolved: [],
  SosStatus.cancelled: [],
  SosStatus.failed: [SosStatus.pendingTransmission],
};

bool canTransition(SosStatus from, SosStatus to) => _sosNext[from]!.contains(to);
bool isOpen(SosStatus s) => !(s == SosStatus.resolved || s == SosStatus.cancelled);

enum CheckinState { completed, upcoming, due, overdueLeader, overdueSupport }

CheckinState assessCheckin(int dueAt, int? completedAt, int now,
    {int graceMs = 600000, int supportAfterMs = 1500000}) {
  if (completedAt != null) return CheckinState.completed;
  if (now < dueAt) return CheckinState.upcoming;
  final late = now - dueAt;
  if (late < graceMs) return CheckinState.due;
  if (late < supportAfterMs) return CheckinState.overdueLeader;
  return CheckinState.overdueSupport;
}
