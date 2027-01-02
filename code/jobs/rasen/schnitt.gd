extends "res://jobs/rasen/basis.gd"
# Gras abschneiden, Prozent, Bezahlung

func prozent(i: int) -> int:
	var e: Dictionary = gaerten[i]
	if e["zustand"] == "fertig":
		return 100
	return int(100.0 * e["zahl"] / (e["b"] * e["t"]))

func _schilder() -> void:
	for i in gaerten.size():
		var e: Dictionary = gaerten[i]
		var t: String = {"offen": "!  Rasen mähen  %d €" % LOHN, "angenommen": "%d %%" % prozent(i), "fertig": "Danke!"}[e["zustand"]]
		e["schild"].text = e["name"] + "\n" + t

func _lokal(i: int, p: Vector3) -> Vector2:
	var h: Dictionary = gaerten[i]["haus"]
	var l: Vector3 = h["basis"].inverse() * (p - h["pos"])
	return Vector2(l.x, l.z)

func maehen(i: int, mitte: Vector3) -> bool:
	var e: Dictionary = gaerten[i]
	var r: Rect2 = spiel.stadt.RASEN
	var c := (_lokal(i, mitte) - r.position) / ZELLE
	var rad := RADIUS / ZELLE
	var neu := 0
	for y in range(maxi(0, int(c.y - rad)), mini(e["t"], int(c.y + rad) + 1)):
		for x in range(maxi(0, int(c.x - rad)), mini(e["b"], int(c.x + rad) + 1)):
			if Vector2(x + 0.5, y + 0.5).distance_to(c) <= rad and e["img"].get_pixel(x, y).r < 0.5:
				e["img"].set_pixel(x, y, Color.WHITE)
				neu += 1
	if neu == 0:
		return false
	e["zahl"] += neu
	if e["zahl"] >= FERTIG_AB * e["b"] * e["t"]:
		_abschliessen(i)
	e["tex"].update(e["img"])
	_schilder()
	return true

func _abschliessen(i: int) -> void:
	var e: Dictionary = gaerten[i]
	e["img"].fill(Color.WHITE)
	e["zahl"] = e["b"] * e["t"]
	e["zustand"] = "fertig"
	e["warten"] = NACHWACHSEN
	aktiv = -1
	for k in gaerten.size():
		if gaerten[k]["zustand"] == "angenommen":
			aktiv = k
	zeigen = 8.0
	Speichern.geld += LOHN
	Speichern.verdient += LOHN
	Speichern.speichern()
	spiel.melden("Rasen fertig: 100 %%!  %s gibt dir %.2f €" % [e["name"], LOHN])
