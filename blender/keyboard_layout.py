# 87-key ANSI TKL layout (unit = 19.05 mm).
# Each row: list of (label, width_u) with ('', -gap) entries for gaps.
# Column x positions are accumulated; nav cluster starts at 15.25u.
U = 0.01905

ALPHA, MOD, ESC, ENTER = 'alpha', 'mod', 'esc', 'enter'

FROW = [('Esc', 1, ESC), (None, 1), ('F1', 1, MOD), ('F2', 1, MOD), ('F3', 1, MOD), ('F4', 1, MOD), (None, 0.5),
        ('F5', 1, ALPHA), ('F6', 1, ALPHA), ('F7', 1, ALPHA), ('F8', 1, ALPHA), (None, 0.5),
        ('F9', 1, MOD), ('F10', 1, MOD), ('F11', 1, MOD), ('F12', 1, MOD), (None, 0.25),
        ('PrtSc', 1, MOD), ('ScrLk', 1, MOD), ('Pause', 1, MOD)]
R1 = [(c, 1, ALPHA) for c in ['~\n`', '!\n1', '@\n2', '#\n3', '$\n4', '%\n5', '^\n6', '&\n7', '*\n8', '(\n9', ')\n0', '_\n-', '+\n=']] + \
     [('Backspace', 2, MOD), (None, 0.25), ('Ins', 1, MOD), ('Home', 1, MOD), ('PgUp', 1, MOD)]
R2 = [('Tab', 1.5, MOD)] + [(c, 1, ALPHA) for c in 'QWERTYUIOP'] + [('{\n[', 1, ALPHA), ('}\n]', 1, ALPHA), ('|\n\\', 1.5, ALPHA), (None, 0.25),
     ('Del', 1, MOD), ('End', 1, MOD), ('PgDn', 1, MOD)]
R3 = [('Caps Lock', 1.75, MOD)] + [(c, 1, ALPHA) for c in 'ASDFGHJKL'] + [(':\n;', 1, ALPHA), ('"\n\'', 1, ALPHA), ('Enter', 2.25, ENTER)]
R4 = [('Shift', 2.25, MOD)] + [(c, 1, ALPHA) for c in 'ZXCVBNM'] + [('<\n,', 1, ALPHA), ('>\n.', 1, ALPHA), ('?\n/', 1, ALPHA), ('Shift', 2.75, MOD),
     (None, 1.25), ('↑', 1, MOD)]
R5 = [('Ctrl', 1.25, MOD), ('Win', 1.25, MOD), ('Alt', 1.25, MOD), ('', 6.25, ALPHA), ('Alt', 1.25, MOD), ('Fn', 1.25, MOD), ('Menu', 1.25, MOD), ('Ctrl', 1.25, MOD),
      (None, 0.25), ('←', 1, MOD), ('↓', 1, MOD), ('→', 1, MOD)]

# (row items, y offset in units from the front edge, sculpt row id)
ROWS = [(R5, 0.0, 4), (R4, 1.0, 4), (R3, 2.0, 3), (R2, 3.0, 2), (R1, 4.0, 1), (FROW, 5.5, 1)]

COLORS = {ALPHA: (226, 218, 200), MOD: (168, 158, 142), ESC: (251, 85, 177), ENTER: (93, 232, 246)}
INK = {ALPHA: (58, 52, 48), MOD: (40, 36, 34), ESC: (40, 10, 30), ENTER: (10, 40, 44)}

def keys():
    """Yield dicts: label, w (u), x (u, left edge), y (u), row, kind."""
    out = []
    for items, y, row in ROWS:
        x = 0.0
        for it in items:
            if it[0] is None:
                x += it[1]; continue
            label, w, kind = it
            out.append(dict(label=label, w=w, x=x, y=y, row=row, kind=kind))
            x += w
    return out
