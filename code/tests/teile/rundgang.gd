extends "res://tests/teile/basis.gd"
# Rundgang durch die Stadt

func rundgang() -> void:
	var st = spiel.stadt
	spiel.meldung.text = ""
	var n := 0
	for typ in ["stadthaus", "modern", "klinker", "mehr", "laden", "bungalow", "hochhaus"]:
		var l: Array = st.haeuser.filter(func(h): return h["typ"] == typ and not h["zuhause"])
		print(typ, " ", l.size())
		if l.is_empty():
			continue
		var h: Dictionary = l[0]
		var t: Vector3 = h["basis"].inverse() * (h["tuer"] - h["pos"])
		n += 1
		await bild("t%d_%s" % [n, typ], st.vor_haus(h, t.x + 2.0, t.z + 2.8), st.vor_haus(h, t.x, t.z - 1.6, 1.3), 11.0)
	var g: Array = spiel.leute.leute.filter(func(l): return l.has("hund"))
	var p: Node3D = g[0]["n"]
	await bild("u_hund", p.position - p.basis.z * 3.5 + p.basis.x * 1.5, p.position + Vector3(0, 0.8, 0), 12.0)
	await bild("u_dackel", p.position - p.basis.z * 2.6 + p.basis.x * 2.2, p.position - p.basis.z * 0.8 + Vector3(0, 0.3, 0), 12.0)
	await bild("u_bank", Vector3(67.5, 0.1, 30.8), Vector3(66, 0.8, 33), 12.0)
	await bild("u_nacht", st.vor_haus(st.zuhause, 7, 11), st.vor_haus(st.zuhause, -4, 4, 1.5), 22.0)
	await bild("u_park", Vector3(70, 0.1, 40), Vector3(66, 0.6, 32), 12.0)
	await bild("u_nachbarn", st.vor_haus(st.haeuser.filter(func(h): return h["kasten_da"] and not h["zuhause"])[0], 1.0, 11.0), st.vor_haus(st.haeuser.filter(func(h): return h["kasten_da"] and not h["zuhause"])[0], -2.0, 6.4, 1.0), 12.0)
