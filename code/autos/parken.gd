extends Node3D
# Ein- und Ausparken auf Parkplätzen und am Straßenrand.
var spuren := []
var plaetze := []       # {"t", "spur", "s", "buchten": [Auto oder null], "x": [..]}
var rng := RandomNumberGenerator.new()

static func _bogen(a: Vector3, ra: Vector3, b: Vector3, rb: Vector3, n := 14) -> PackedVector3Array:
	var d := a.distance_to(b) * 0.42
	var e := PackedVector3Array()
	for i in n + 1:
		e.append(a.bezier_interpolate(a + ra * d, b - rb * d, b, float(i) / n))
	return e

func _plaetze_einrichten(stadt: Node) -> void:
	for d in stadt.parkplaetze:
		for sp in spuren:
			if sp.name == d["strasse"] and sp.seite == d["seite"]:
				var t: Transform3D = d["t"]
				var s: float = sp.naechste(t * Vector3(0, 0, d["weit"] - 2.0))
				plaetze.append({"t": t, "spur": sp, "s": s, "x": d["x"], "buchten": [null, null, null, null], "sperre": 0.0})

func _auf_bucht(a: Dictionary, platz: Dictionary, nr: int) -> void:
	var t: Transform3D = platz["t"]
	a["zustand"] = "platz"
	a["platz"] = platz
	a["bucht"] = nr
	a["warten"] = rng.randf_range(15, 90)
	a["jetzt"] = 0.0
	platz["buchten"][nr] = a
	a["n"].position = t * Vector3(platz["x"][nr], 0.05, -3.7)
	a["n"].rotation.y = t.basis.get_euler().y + PI / 2

func _einparken(a: Dictionary, platz: Dictionary, nr: int) -> void:
	var t: Transform3D = platz["t"]
	var vor := -t.basis.z
	var tor := t * Vector3(1.4, 0.05, 7.2)
	var weg := _bogen(a["n"].position, a["n"].basis.x, tor, vor)
	weg.append_array(_bogen(tor, vor, t * Vector3(platz["x"][nr], 0.05, -3.7), vor))
	platz["buchten"][nr] = a
	_weg_starten(a, [[weg, 1.0]], func(): _auf_bucht(a, platz, nr))

func _ausparken(a: Dictionary) -> void:
	var platz: Dictionary = a["platz"]
	var t: Transform3D = platz["t"]
	var x: float = platz["x"][a["bucht"]]
	var s := 1.0 if x > 0 else -1.0
	var hinten := t * Vector3(x + s * 2.4, 0.05, 2.9)
	var zur_seite := t.basis.x * s
	var rueck := _bogen(t * Vector3(x, 0.05, -3.7), t.basis.z, hinten, zur_seite)
	var tor := t * Vector3(-1.5, 0.05, 7.6)
	var sp: Spur = platz["spur"]
	var ende: Array = sp.ort(platz["s"] + 9.0)
	var raus := _bogen(hinten, -zur_seite, tor, t.basis.z)
	raus.append_array(_bogen(tor, t.basis.z, ende[0] + Vector3(0, 0.05, 0), ende[1]))
	platz["sperre"] = 9.0
	_weg_starten(a, [[rueck, -1.0], [raus, 1.0]], func():
		platz["buchten"][a["bucht"]] = null
		a["zustand"] = "fahrt"
		a["spur"] = sp
		a["s"] = platz["s"] + 9.0
		a["quer"] = 0.0
		a["lust"] = rng.randf_range(40, 120)
		sp.autos.append(a))

func _weg_starten(a: Dictionary, stuecke: Array, fertig: Callable) -> void:
	a["zustand"] = "weg"
	a["stuecke"] = stuecke
	a["fertig"] = fertig
	a["wi"] = 0

# Fährt eine Linie ab, vorwärts oder rückwärts.
func _weg_fahren(a: Dictionary, delta: float, halt: bool) -> void:
	var n: Node3D = a["n"]
	var st: Array = a["stuecke"][0]
	var linie: PackedVector3Array = st[0]
	a["jetzt"] = move_toward(a["jetzt"], 0.0 if halt else 2.6, delta * 3.0)
	var rest: float = a["jetzt"] * delta
	AutoModell.raeder_drehen(n, rest * st[1])
	while rest > 0 and a["wi"] < linie.size():
		var d: Vector3 = linie[a["wi"]] - n.position
		if d.length() <= rest:
			rest -= d.length()
			n.position = linie[a["wi"]]
			a["wi"] += 1
		else:
			n.position += d.normalized() * rest
			rest = 0
	if a["wi"] < linie.size():
		var r: Vector3 = (linie[a["wi"]] - linie[maxi(0, a["wi"] - 1)]) * st[1]
		if r.length() > 0.01:
			n.rotation.y = lerp_angle(n.rotation.y, atan2(-r.z, r.x), minf(1.0, delta * 5.0))
	else:
		a["stuecke"].pop_front()
		a["wi"] = 0
		a["jetzt"] = 0.0
		if a["stuecke"].is_empty():
			a["fertig"].call()

func _luecke_hinten(sp: Spur, s: float, meter: float) -> bool:
	for b in sp.autos:
		if b["zustand"] == "fahrt" and sp.abstand(b["s"], s) < meter:
			return false
		if b["zustand"] == "fahrt" and sp.abstand(s, b["s"]) < 7.0:
			return false
	return true

# Auto auf der Straße möchte parken: erst Parkplatz, sonst am Rand.
func _parkwunsch(a: Dictionary) -> void:
	var sp: Spur = a["spur"]
	if a["lang"] < 5.0:
		for platz in plaetze:
			if platz["spur"] == sp and platz["sperre"] <= 0:
				var vor: float = sp.abstand(a["s"], platz["s"] - 8.5)
				if vor < 1.2:
					var frei := range(4).filter(func(i): return platz["buchten"][i] == null)
					if frei.size() > 0:
						sp.autos.erase(a)
						platz["sperre"] = 8.0
						_einparken(a, platz, frei[rng.randi() % frei.size()])
						return
	if a["lang"] < 8.0 and a["lust"] < -12 and a.get("ziel_rand", -1.0) < 0 and sp.rand_frei(a["s"] + 14.0, a["halb"]):
		a["ziel_rand"] = fposmod(a["s"] + 14.0, sp.laenge)
