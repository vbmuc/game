extends "res://welt/stadt/strassenbau.gd"
# Feste Körper: Was hier eingetragen ist, kann man nicht durchlaufen, aber draufspringen.
var koerper := {}        # Zelle -> StaticBody3D
var dinge := []          # benutzbare Sachen: {"pos", "r", "text", "tun": Callable}
var wasser := []         # [Transform, Rect2, Wasserhöhe, Bodenhöhe]: hier schwimmt man
var federn := []         # [Mitte, Radius, Höhe]: Trampoline

func _zelle(p: Vector3) -> StaticBody3D:
	var k := Vector2i(int(floor(p.x / 24.0)), int(floor(p.z / 24.0)))
	if not koerper.has(k):
		koerper[k] = StaticBody3D.new()
		add_child(koerper[k])
	return koerper[k]

func fest(t: Transform3D, pos: Vector3, gr: Vector3) -> void:
	var cs := CollisionShape3D.new()
	var s := BoxShape3D.new()
	s.size = gr
	cs.shape = s
	cs.transform = t * Transform3D(Basis(), pos)
	_zelle(cs.position).add_child(cs)

func fest_rund(pos: Vector3, r: float, h: float) -> void:
	var cs := CollisionShape3D.new()
	var s := CylinderShape3D.new()
	s.radius = r
	s.height = h
	cs.shape = s
	cs.position = pos
	_zelle(pos).add_child(cs)

# Wasserhöhe an dieser Stelle, oder -999
func wasser_bei(p: Vector3) -> float:
	for w in wasser:
		var l: Vector3 = w[0].affine_inverse() * p
		if w[1].has_point(Vector2(l.x, l.z)) and p.y > w[3] - 1.0:
			return w[2]
	return -999.0

func kiste(t: Transform3D, pos: Vector3, gr: Vector3, mat: Material, neigung := 0.0, festes := true) -> void:
	var k := Bau.kasten(self, t * pos, gr, mat)
	k.basis = t.basis * Basis(Vector3.RIGHT, neigung)
	if festes and pos.y + gr.y / 2 > 0.2:
		fest(t * Transform3D(Basis(Vector3.RIGHT, neigung), pos), Vector3.ZERO, gr)
