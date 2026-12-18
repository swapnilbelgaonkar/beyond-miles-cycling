// DEMONSTRATION DATA. Every person, phone number and record here is fictional.
// The route is an illustrative straight-line corridor between towns, NOT a
// verified, legal or safe cycling route. Remove before production.
import 'package:flutter/material.dart';

import 'domain.dart';

class Waypoint {
  final String name, country;
  final LatLng pos;
  final int elevM;
  const Waypoint(this.name, double lat, double lng, this.elevM, [this.country = 'India'])
      : pos = LatLng(lat, lng);
}

const waypoints = <Waypoint>[
  Waypoint('Pune', 18.5204, 73.8567, 560),
  Waypoint('Ahmednagar', 19.0948, 74.748, 650),
  Waypoint('Aurangabad', 19.8762, 75.3433, 568),
  Waypoint('Jalna', 19.841, 75.8864, 500),
  Waypoint('Akola', 20.7002, 77.0082, 290),
  Waypoint('Amravati', 20.9374, 77.7796, 343),
  Waypoint('Nagpur', 21.1458, 79.0882, 310),
  Waypoint('Bhandara', 21.1667, 79.65, 245),
  Waypoint('Durg', 21.1904, 81.2849, 300),
  Waypoint('Raipur', 21.2514, 81.6296, 298),
  Waypoint('Bilaspur', 22.0797, 82.1409, 264),
  Waypoint('Ambikapur', 23.1181, 83.1956, 623),
  Waypoint('Ranchi', 23.3441, 85.3096, 651),
  Waypoint('Dhanbad', 23.7957, 86.4304, 222),
  Waypoint('Durgapur', 23.5204, 87.3119, 65),
  Waypoint('Malda', 25.0108, 88.1411, 30),
  Waypoint('Siliguri', 26.7271, 88.3953, 122),
  Waypoint('Phuentsholing', 26.8516, 89.3884, 293, 'Bhutan'),
  Waypoint('Thimphu', 27.4728, 89.639, 2334, 'Bhutan'),
];

final routePath = [for (final w in waypoints) w.pos];
final routeCum = cumulativeKm(routePath);
double get routeTotalKm => routeCum.last;

class DayPlan {
  final int day, from, to;
  final bool rest;
  const DayPlan(this.day, this.from, this.to, {this.rest = false});
  double get km => rest ? 0 : routeCum[to] - routeCum[from];
  String get title => rest ? 'Rest day in ${waypoints[from].name}' : '${waypoints[from].name} → ${waypoints[to].name}';
}

final days = () {
  const legs = [
    [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, -1], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11],
    [11, 12], [12, 13], [13, 14], [14, 15], [15, 16], [16, -1], [16, 17], [17, 18],
  ];
  return [
    for (var i = 0; i < legs.length; i++)
      legs[i][1] == -1
          ? DayPlan(i + 1, legs[i][0], legs[i][0], rest: true)
          : DayPlan(i + 1, legs[i][0], legs[i][1])
  ];
}();

const currentDay = 6;
DayPlan get today => days[currentDay - 1];

class Rider {
  final String id, name, initials, bike, bloodGroup, contactName, contactRelation;
  final Color color;
  final int targetKm;
  final bool leader;
  const Rider(this.id, this.name, this.initials, this.color, this.bike, this.bloodGroup, this.contactName,
      this.contactRelation, this.targetKm,
      {this.leader = false});
  String get first => name.split(' ').first;
}

const riders = <Rider>[
  Rider('r1', 'Rohan Deshpande', 'RD', Color(0xFF5B38F5), 'Trek 520', 'B+', 'Meera Deshpande', 'Sister', 140,
      leader: true),
  Rider('r2', 'Priya Joshi', 'PJ', Color(0xFFE639CF), 'Surly Disc Trucker', 'O+', 'Anil Joshi', 'Father', 130),
  Rider('r3', 'Kabir Mehta', 'KM', Color(0xFF1FA971), 'Giant ToughRoad', 'Not recorded', 'Nisha Mehta', 'Spouse', 140),
  Rider('r4', 'Ananya Patil', 'AP', Color(0xFFE08A00), 'Fuji Touring', 'A+', 'Suresh Patil', 'Father', 125),
  Rider('r5', 'Vikram Rao', 'VR', Color(0xFF2F7BEA), 'Cannondale Topstone', 'Not recorded', 'Lakshmi Rao', 'Mother', 140),
  Rider('r6', 'Sneha Kulkarni', 'SK', Color(0xFFF16A91), 'Merida Silex', 'AB+', 'Rahul Kulkarni', 'Brother', 130),
];

Rider riderById(String id) => riders.firstWhere((r) => r.id == id);

const channels = ['General', 'Route & Navigation', 'Safety', 'Food & Stay'];

const expenseCategories = ['Food', 'Accommodation', 'Repairs', 'Fuel (support)', 'Medical', 'Other'];

const emergencyNumbers = [
  ('India', 'All emergencies', '112'),
  ('India', 'Ambulance', '108'),
  ('Bhutan', 'Emergency', '112'),
  ('Bhutan', 'Police', '113'),
];
