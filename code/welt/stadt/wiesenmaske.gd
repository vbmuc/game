extends "res://welt/stadt/natur.gd"
# Wo Gras wächst

# Wo wächst Gras? Weiß = Wiese. Auflösung 0,4 m.
func wiesen_maske() -> Image:
	var px := 0.4
	var img := Image.create(625, 575, false, Image.FORMAT_L8)
	img.fill(Color.WHITE)
	var rechteck := func(x0: float, z0: float, x1: float, z1: float) -> void:
		var a := Vector2i(int((x0 + 125) / px), int((z0 + 115) / px))
		var b := Vector2i(int(ceil((x1 + 125) / px)), int(ceil((z1 + 115) / px)))
		img.fill_rect(Rect2i(a, b - a), Color.BLACK)
	var kreis := func(p: Vector3, r: float) -> void:
		var z := -r
		while z <= r:
			var b := sqrt(maxf(0.0, r * r - z * z))
			rechteck.call(p.x - b, p.z + z, p.x + b, p.z + z + 0.1)
			z += px
	for name in Strassen.wege():
		for p in Strassen.wege()[name]["p"]:
			kreis.call(p, 6.75)
	rechteck.call(FLUSS_A - 0.3, -115.0, FLUSS_B + 0.3, 115.0)
	rechteck.call(70.4, 9.0, 73.6, 55.0)
	rechteck.call(57.0, 28.4, 91.0, 31.6)
	kreis.call(Vector3(72, 0, 30), 4.2)
	rechteck.call(61.0, 15.0, 65.0, 19.0)
	for q in frei_von_gras:
		var t: Transform3D = q[0]
		var r: Rect2 = q[1]
		var inv := t.affine_inverse()
		var reich := r.position.abs().max(r.end.abs()).length()
		for y in range(maxi(0, int((t.origin.z - reich + 115) / px)), mini(575, int((t.origin.z + reich + 115) / px) + 1)):
			for x in range(maxi(0, int((t.origin.x - reich + 125) / px)), mini(625, int((t.origin.x + reich + 125) / px) + 1)):
				var l := inv * Vector3(x * px - 125 + px / 2, 0, y * px - 115 + px / 2)
				if r.has_point(Vector2(l.x, l.z)):
					img.set_pixel(x, y, Color.BLACK)
	maske_bild = img
	return img

var maske_bild: Image
func ist_wiese(p: Vector3) -> bool:
	var x := int((p.x + 125) / 0.4)
	var y := int((p.z + 115) / 0.4)
	return maske_bild != null and x >= 0 and y >= 0 and x < 625 and y < 575 and maske_bild.get_pixel(x, y).r > 0.5
