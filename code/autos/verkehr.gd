extends "res://autos/parken.gd"
# Verkehr: Autos fahren einzeln mit Abstand, weichen parkenden Autos aus, parken ein und wieder aus.
var autos := []
var scheinwerfer := []
var nr := 0

func _ready() -> void:
	rng.seed = 5
	var stadt: Node = get_parent().stadt
	for name in Strassen.wege():
		for s in [1.0, -1.0]:
			spuren.append(Spur.aus_strasse(name, s))
	_plaetze_einrichten(stadt)
	_verbote(stadt)
	# fahrende Autos, gleichmäßig verteilt und gegeneinander versetzt
	for sp in spuren:
		if not sp.rund:
			continue
		var n := int(sp.laenge / 75.0)
		for k in n:
			var a := _neues_auto()
			a["spur"] = sp
			a["s"] = sp.laenge * (k + (0.5 if sp.seite > 0 else 0.0) + rng.randf_range(-0.12, 0.12)) / n
			sp.autos.append(a)
			_hinstellen(a)
	# Parkplätze: mal voll, mal fast leer
	for platz in plaetze:
		for i in 4:
			if rng.randf() < 0.5:
				_auf_bucht(_neues_auto(true), platz, i)
	# am Straßenrand
	for sp in spuren:
		for k in int(sp.laenge / 42.0):
			var s: float = rng.randf() * sp.laenge
			if not sp.rand_frei(s, 2.4):
				continue
			var a := _neues_auto(true)
			a["spur"] = sp
			a["s"] = s
			a["zustand"] = "rand"
			a["quer"] = 1.05
			a["warten"] = rng.randf_range(20, 160) if sp.rund else 1e9
			sp.autos.append(a)
			_hinstellen(a)

# Nicht parken: Kreuzungen, Brücken, Einfahrten, neben Inseln
func _verbote(stadt: Node) -> void:
	for sp in spuren:
		var von := -1.0
		for i in sp.p.size():
			var q: Vector3 = sp.p[i]
			var schlecht: bool = Strassen.abstand(q, sp.name) < 11.0 or (q.x > stadt.FLUSS_A - 8 and q.x < stadt.FLUSS_B + 8) or (not sp.rund and (i < 8 or i > sp.p.size() - 9))
			for e in stadt.einfahrten:
				var r: Rect2 = e[1]
				var m: Vector3 = e[0] * Vector3(r.get_center().x, 0, r.end.y)
				if m.distance_to(q) < r.size.x / 2 + 5.5:
					schlecht = true
			if schlecht and von < 0:
				von = sp.l[i]
			elif not schlecht and von >= 0:
				sp.verboten.append([von, sp.l[i]])
				von = -1.0
		if von >= 0:
			sp.verboten.append([von, sp.laenge - 0.1])

func _neues_auto(klein := false) -> Dictionary:
	while klein and AutoModell.TYPEN[AutoModell.MISCHUNG[nr % AutoModell.MISCHUNG.size()][0]]["lang"] > 5.0:
		nr += 1
	var n := AutoModell.aus_mischung(nr)
	nr += 1
	add_child(n)
	var typ: Dictionary = AutoModell.TYPEN[n.get_meta("typ")]
	var koerper := AnimatableBody3D.new()
	koerper.sync_to_physics = false
	var cs := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(typ["lang"], typ["hoch"], typ["breit"])
	cs.shape = box
	cs.position.y = typ["hoch"] / 2 + 0.1
	koerper.add_child(cs)
	n.add_child(koerper)
	_lichter(n, typ)
	var v := rng.randf_range(5.5, 6.2) if typ["lang"] > 6.5 else rng.randf_range(6.5, 8.5)
	var a := {"n": n, "typ": n.get_meta("typ"), "zustand": "fahrt", "v": v, "jetzt": 0.0, "halb": typ["lang"] / 2, "lang": typ["lang"], "quer": 0.0, "lust": rng.randf_range(10, 120), "spur": null, "s": 0.0, "steht": 0.0}
	autos.append(a)
	return a

func _lichter(a: Node3D, typ: Dictionary) -> void:
	var vorn: Array = typ["licht"]
	var heck: Array = typ["heck"]
	var licht := SpotLight3D.new()
	licht.position = Vector3(vorn[0] + 0.2, vorn[1], 0)
	licht.rotation = Vector3(-0.12, -PI / 2, 0)
	licht.spot_range = 14.0
	licht.spot_angle = 32.0
	licht.light_color = Color(1, 0.95, 0.85)
	licht.light_volumetric_fog_energy = 2.0
	licht.distance_fade_enabled = true
	licht.distance_fade_begin = 60.0
	a.add_child(licht)
	var birnen := Mat.leuchten(Color(1, 0.95, 0.8), 0.0)
	var rueck := Mat.leuchten(Color(1, 0.05, 0.02), 0.0)
	var lampen := []
	for z in [-1.0, 1.0]:
		lampen.append(Bau.kasten(a, Vector3(vorn[0], vorn[1], z * vorn[2]), Vector3(0.05, 0.06, 0.2), birnen))
		lampen.append(Bau.kasten(a, Vector3(heck[0], heck[1], z * heck[2]), Vector3(0.05, 0.07, 0.2), rueck))
	scheinwerfer.append([licht, birnen, rueck, lampen, a])

func _hinstellen(a: Dictionary) -> void:
	var o: Array = a["spur"].ort(a["s"])
	var r: Vector3 = o[1]
	a["n"].position = o[0] + Vector3(-r.z, 0, r.x) * a["quer"] + Vector3(0, 0.035, 0)
	a["n"].rotation.y = atan2(-r.z, r.x)

func aktualisieren(delta: float, spieler: Vector3, nacht: float) -> void:
	for platz in plaetze:
		platz["sperre"] -= delta
	for a in autos:
		var n: Node3D = a["n"]
		var zum := spieler - n.position
		zum.y = 0
		var blick := n.basis.x
		if a["zustand"] == "weg" and a["stuecke"][0][1] < 0:
			blick = -blick
		var im_weg: bool = zum.length() < a["halb"] + 4.5 and zum.normalized().dot(blick) > 0.75 and absf(spieler.y) < 2.5
		match a["zustand"]:
			"fahrt":
				_fahren(a, delta, im_weg)
			"rand":
				a["warten"] -= delta
				if a["warten"] < 0 and not im_weg and _luecke_hinten(a["spur"], a["s"], 16.0):
					a["zustand"] = "fahrt"
					a["lust"] = rng.randf_range(40, 140)
			"platz":
				a["warten"] -= delta
				var pl: Dictionary = a["platz"]
				if a["warten"] < 0 and pl["sperre"] <= 0 and _luecke_hinten(pl["spur"], pl["s"] + 9.0, 24.0):
					_ausparken(a)
			"weg":
				_weg_fahren(a, delta, im_weg)
	_licht(nacht)

func _fahren(a: Dictionary, delta: float, im_weg: bool) -> void:
	var sp: Spur = a["spur"]
	var vor := 1e9           # Abstand zum nächsten fahrenden Auto
	var ausweichen := false
	var fahrende := 0
	for b in sp.autos:
		if b == a:
			continue
		var d := sp.abstand(a["s"], b["s"])
		if b["zustand"] == "fahrt":
			fahrende += 1
			vor = minf(vor, d - a["halb"] - b["halb"])
		else:
			if d < a["halb"] + 11.0 or sp.laenge - d < a["halb"] + b["halb"] + 1.5:
				ausweichen = true
	# Abstand gleichmäßig halten: wer aufläuft, fährt langsamer, wer zurückfällt, schneller
	var soll: float = a["v"] * clampf(vor / (sp.laenge / (fahrende + 1)) + 0.35, 0.6, 1.2)
	soll = minf(soll, maxf(0.0, (vor - 3.0) * 0.9))
	var quer := -1.0 if ausweichen else 0.0
	a["lust"] -= delta
	if a.get("ziel_rand", -1.0) >= 0:
		var rest := sp.abstand(a["s"], a["ziel_rand"])
		if rest > sp.laenge / 2:
			rest = 0.0
		soll = minf(soll, maxf(0.7, rest * 0.6))
		quer = 1.05 if rest < 9.0 else quer
		if rest < 0.25:
			a["ziel_rand"] = -1.0
			a["zustand"] = "rand"
			a["warten"] = rng.randf_range(20, 80)
			a["jetzt"] = 0.0
	elif a["lust"] < 0:
		_parkwunsch(a)
		if a["zustand"] != "fahrt":
			return
	if im_weg:
		soll = 0.0
	a["steht"] = a["steht"] + delta if im_weg else 0.0
	a["jetzt"] = move_toward(a["jetzt"], soll, delta * (12.0 if soll < a["jetzt"] else 2.6))
	var weg: float = a["jetzt"] * delta
	a["s"] = fposmod(a["s"] + weg, sp.laenge)
	var vorher: float = a["quer"]
	a["quer"] = move_toward(a["quer"], quer, weg * 0.22)
	AutoModell.raeder_drehen(a["n"], weg)
	_hinstellen(a)
	if weg > 0.0001:
		a["n"].rotation.y -= atan2(a["quer"] - vorher, weg)

func _licht(nacht: float) -> void:
	for s in scheinwerfer:
		var an := nacht > 0.2
		s[0].visible = an
		s[0].light_energy = nacht * 5.0
		s[1].emission_energy_multiplier = nacht * 5.0
		s[2].emission_energy_multiplier = nacht * 3.0
		for b in s[3]:
			b.visible = an
