import 'package:beyond_miles_rider/domain.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('haversine Pune to Nagpur is about 620 km straight-line', () {
    final d = haversineKm(const LatLng(18.5204, 73.8567), const LatLng(21.1458, 79.0882));
    expect(d, closeTo(622, 15));
  });

  test('validateTrack rejects poor accuracy, duplicates, order and jumps', () {
    const a = GpsSample(20.0, 77.0, 0, 5);
    const dup = GpsSample(20.001, 77.0, 0, 5);
    const poor = GpsSample(20.002, 77.0, 60000, 120);
    const jump = GpsSample(21.0, 77.0, 120000, 5); // ~110 km in 2 min
    const ok = GpsSample(20.003, 77.0, 180000, 8);
    const old = GpsSample(20.004, 77.0, 100000, 8);
    final v = validateTrack([a, dup, poor, jump, ok, old]);
    expect(v.accepted.length, 2);
    expect(v.rejected[RejectReason.duplicate], 1);
    expect(v.rejected[RejectReason.poorAccuracy], 1);
    expect(v.rejected[RejectReason.implausibleSpeed], 1);
    expect(v.rejected[RejectReason.outOfOrder], 1);
  });

  test('rideStats skips gaps instead of inventing distance', () {
    final s = [
      const GpsSample(20.0, 77.0, 0, 5),
      const GpsSample(20.005, 77.0, 60000, 5),
      const GpsSample(20.2, 77.0, 3600000, 5), // 1 h gap
    ];
    final r = rideStats(s);
    expect(r.gaps, 1);
    expect(r.distanceKm, closeTo(0.55, 0.05));
  });

  test('freshness never calls an old position live', () {
    expect(freshness(1000, 1000 + 60000), Freshness.live);
    expect(freshness(1000, 1000 + 300000), Freshness.recent);
    expect(freshness(1000, 1000 + 3600000), Freshness.stale);
    expect(freshness(null, 5), Freshness.unknown);
  });

  test('badges are awarded once only', () {
    final first = newDistanceAwards('r1', 120, {});
    expect(first, ['first-pedal', 'momentum', 'century']);
    final keys = first.map((b) => achievementKey('r1', b)).toSet();
    expect(newDistanceAwards('r1', 120, keys), isEmpty);
    expect(nextBadge(120)!.id, 'explorer');
  });

  test('team progress is not a sum', () {
    expect(teamRouteProgressKm([10, 20, 30, 40]), 30);
    expect(teamRouteProgressKm([10, 20, 30, 40], majority: false), 10);
  });

  test('money: parsing, formatting, equal split adds up exactly', () {
    expect(toMinor('450.5'), 45050);
    expect(() => toMinor('4.505'), throwsFormatException);
    expect(formatMinor(12345678), '₹1,23,456.78');
    final s = equalShares(1000, ['c', 'a', 'b']);
    expect(s, {'a': 334, 'b': 333, 'c': 333});
    expect(s.values.reduce((a, b) => a + b), 1000);
  });

  test('balances and settlement clear every debt', () {
    final net = netBalances(['a', 'b', 'c'], [
      (payer: 'a', amount: 900, shares: equalShares(900, ['a', 'b', 'c'])),
    ], []);
    expect(net, {'a': 600, 'b': -300, 'c': -300});
    final plan = settlementPlan(net);
    expect(plan.length, 2);
    expect(plan.every((t) => t.to == 'a' && t.amountMinor == 300), isTrue);
  });

  test('SOS cannot skip to acknowledged from created', () {
    expect(canTransition(SosStatus.created, SosStatus.acknowledged), isFalse);
    expect(canTransition(SosStatus.sentToServer, SosStatus.acknowledged), isTrue);
    expect(canTransition(SosStatus.resolved, SosStatus.created), isFalse);
  });

  test('check-in escalates leader then support', () {
    expect(assessCheckin(1000, null, 500), CheckinState.upcoming);
    expect(assessCheckin(0, null, 60000), CheckinState.due);
    expect(assessCheckin(0, null, 700000), CheckinState.overdueLeader);
    expect(assessCheckin(0, null, 1600000), CheckinState.overdueSupport);
    expect(assessCheckin(0, 10, 1600000), CheckinState.completed);
  });
}
