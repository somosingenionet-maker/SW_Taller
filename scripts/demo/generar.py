# Datos de demostración del taller «Talleres InGenio S.L.» (emp-demo), que es también el de las pruebas automáticas.
# Uso: vaciar antes el taller (ver vaciar.sql), luego `python3 -I generar.py` y `node cargar.mjs`, y por último aplicar
# aceite.sql. Las pruebas e2e dependen de algunos de estos datos (veh-test-01/02, 4821LMP, 2937KBR, 7356HFS,
# 1007DDT de Daniela, OT-2026-015/018/022/028 y Antonio Fernández Gómez con 3 órdenes): si se cambian, cambiar también e2e/.
import uuid, json, random, os, datetime as dt
AQUI = os.path.dirname(os.path.abspath(__file__))
random.seed(7)
E = 'emp-demo'
HOY = dt.date(2026, 11, 30)
L = 'TRWAGMYFPDXBNJZSQVHLCKE'
def dni(n): return f"{n:08d}{L[n % 23]}"
def q(s):
    if s is None: return 'null'
    if isinstance(s, bool): return 'true' if s else 'false'
    if isinstance(s, (int, float)): return repr(round(s, 2)) if isinstance(s, float) else str(s)
    return "'" + str(s).replace("'", "''") + "'"
def ts(d, h=10, m=0): return f"{d.isoformat()} {h:02d}:{m:02d}:00+01"
def uid(): return str(uuid.uuid4())
out = []
SIN_ID = {'eventos_ot', 'movimientos_stock', 'compra_lineas', 'citas', 'lineas_factura'}
def ins(tabla, fila, guardar_id=False):
    if (tabla in SIN_ID or (tabla in ('lineas_ot', 'inspeccion_puntos') and not guardar_id)) and 'id' in fila: fila = {k: v for k, v in fila.items() if k != 'id'}
    fila = {k: (None if v == '§null' else (uid() if v == '§gen_random_uuid()::text' else v)) for k, v in fila.items()}
    out.append({'op': 'insert', 'table': tabla, 'row': fila})
def upd(tabla, id_, valores): out.append({'op': 'update', 'table': tabla, 'id': id_, 'values': valores})

# ---------- Técnicos ----------
TEC = {
 'javier': ('Javier Molina', 'Mecánica general', '600000101'),
 'raul':   ('Raúl Ortega', 'Electricidad y diagnosis', '600000102'),
 'marta':  ('Marta Gil', 'Neumáticos y frenos', '600000103'),
}
tec_id = {}
for k, (n, esp, tel) in TEC.items():
    tec_id[k] = uid()
    ins('tecnicos', dict(id=tec_id[k], empresa_id=E, nombre=n, especialidad=esp, telefono=tel, activo=True, portal_token='§gen_random_uuid()::text'))

# ---------- Clientes ----------
CLI = [
 ('antonio', 'Antonio', 'Fernández Gómez', 48291736, 'antonio.fernandez@example.com', '600000201', 'Calle Reina Victoria 12, 03201', True),
 ('daniela', 'Daniela', 'Ruiz Vega', 21473958, 'daniela.ruiz@example.com', '600000202', 'Avenida de Alicante 88, 03203', True),
 ('lucia', 'Lucía', 'Navarro Pérez', 33851207, 'lucia.navarro@example.com', '600000203', 'Calle Corredora 5, 03202', True),
 ('javierm', 'Javier', 'Martín Sanz', 52069184, 'javier.martin@example.com', '600000204', 'Calle Almórida 21, 03203', False),
 ('carmen', 'Carmen', 'López Herrera', 74120395, 'carmen.lopez@example.com', '600000205', 'Plaza de Barcelona 3, 03201', True),
 ('pablo', 'Pablo', 'Sánchez Ortiz', 29846513, 'pablo.sanchez@example.com', '600000206', 'Calle Pedro Juan Perpiñán 40, 03204', False),
 ('laura', 'Laura', 'Gómez Ibáñez', 48713092, 'laura.gomez@example.com', '600000207', 'Calle Jorge Juan 17, 03201', False),
 ('levante', 'Transportes Levante S.L.', '', None, 'flota@example.com', '600000208', 'Polígono Carrús, nave 14, 03206', True),
 ('miguel', 'Miguel Ángel', 'Torres Ruiz', 20194836, 'miguelangel.torres@example.com', '600000209', 'Calle Ángel 33, 03203', False),
 ('elena', 'Elena', 'Castillo Moreno', 36592018, 'elena.castillo@example.com', '600000210', 'Avenida de la Libertad 62, 03205', True),
 ('david', 'David', 'Romero Gil', 51837264, 'david.romero@example.com', '600000211', 'Calle Mayor 70, 03202', False),
 ('sofia', 'Sofía', 'Delgado Marín', 47209531, 'sofia.delgado@example.com', '600000212', 'Calle Hospital 9, 03203', False),
 ('alberto', 'Alberto', 'Vidal Prieto', 22948175, 'alberto.vidal@example.com', '600000213', 'Calle Doctor Caro 14, 03201', False),
]
cli_id = {}; cli_nombre = {}
for k, n, ap, num, mail, tel, dir_, portal in CLI:
    cli_id[k] = 'cli-demo-' + k
    nif = 'B53418276' if k == 'levante' else dni(num)
    cli_nombre[k] = (n + ' ' + ap).strip()
    ins('clientes', dict(id=cli_id[k], empresa_id=E, nombre=n, apellidos=ap, nif_nie_pasaporte=nif, correo=mail, telefono=tel,
        direccion=dir_, ciudad='Elche', pais='España', fecha_registro=str(HOY - dt.timedelta(days=random.randint(60, 120))),
        portal_token='§gen_random_uuid()::text' if portal else None))

# ---------- Vehículos (ids fijos para las pruebas automáticas: veh-test-01 y veh-test-02) ----------
def vin(): return ''.join(random.choice('ABCDEFGHJKLMNPRSTUVWXYZ0123456789') for _ in range(17))
VEH = [
 ('veh-test-01', 'javierm', 'Seat', 'León', 2017, 'Gris', 'gasolina', '4821LMP', 98450, 'turismo', '2027-05-14', '2027-03-02', '2027-04-30'),
 ('veh-test-02', 'carmen', 'Renault', 'Clio', 2020, 'Blanco', 'gasolina', '2937KBR', 41200, 'turismo', '2027-02-18', '2027-06-11', '2027-04-30'),
 ('veh-golf', 'pablo', 'Volkswagen', 'Golf', 2016, 'Azul', 'diesel', '7356HFS', 132800, 'turismo', '2026-12-09', '2027-01-20', '2027-04-30'),
 ('veh-corolla', 'daniela', 'Toyota', 'Corolla', 2019, 'Rojo', 'hibrido', '1007DDT', 67300, 'turismo', '2027-09-03', '2027-02-15', '2027-04-30'),
 ('veh-308', 'lucia', 'Peugeot', '308', 2018, 'Negro', 'diesel', '5832JKL', 104900, 'turismo', '2026-12-21', '2027-05-08', '2027-04-30'),
 ('veh-transit', 'levante', 'Ford', 'Transit Custom', 2016, 'Blanco', 'diesel', '8814LBN', 211500, 'furgoneta', '2027-01-12', '2027-03-31', '2027-04-30'),
 ('veh-kangoo', 'levante', 'Renault', 'Kangoo', 2019, 'Blanco', 'diesel', '3390KCD', 156300, 'furgoneta', '2026-12-04', '2027-03-31', '2027-04-30'),
 ('veh-picasso', 'laura', 'Citroën', 'C4 Picasso', 2014, 'Plata', 'diesel', '6521GHJ', 168700, 'turismo', '2027-03-27', '2027-07-19', '2027-04-30'),
 ('veh-sportage', 'antonio', 'Kia', 'Sportage', 2021, 'Gris oscuro', 'gasolina', '2245LKM', 38900, 'turismo', '2027-06-30', '2027-02-27', '2027-04-30'),
 ('veh-serie3', 'miguel', 'BMW', 'Serie 3', 2015, 'Negro', 'diesel', '9073JWS', 154200, 'turismo', '2026-11-26', '2027-01-09', '2027-04-30'),
 ('veh-tucson', 'elena', 'Hyundai', 'Tucson', 2022, 'Blanco', 'hibrido', '4467LPF', 29400, 'turismo', '2028-03-15', '2027-08-22', '2027-04-30'),
 ('veh-corsa', 'david', 'Opel', 'Corsa', 2018, 'Rojo', 'gasolina', '1158KMT', 87600, 'turismo', '2027-04-18', '2026-12-28', '2027-04-30'),
 ('veh-sandero', 'sofia', 'Dacia', 'Sandero', 2020, 'Azul', 'gasolina', '7702LBC', 52100, 'turismo', '2027-07-07', '2027-04-02', '2027-04-30'),
 ('veh-vito', 'alberto', 'Mercedes-Benz', 'Vito', 2017, 'Gris', 'diesel', '5519KZP', 189300, 'furgoneta', '2027-02-02', '2027-05-25', '2027-04-30'),
 ('veh-qashqai', 'antonio', 'Nissan', 'Qashqai', 2017, 'Plata', 'diesel', '3086JVR', 121400, 'turismo', '2027-08-11', '2027-02-27', '2027-04-30'),
]
veh = {}
cv_pend = []
for vid, ck, marca, modelo, anio, color, comb, mat, km, tipo, itv, seg, imp in VEH:
    veh[vid] = dict(cliente=ck, marca=marca, modelo=modelo, mat=mat, km=km)
    ins('vehiculos', dict(id=vid, empresa_id=E, marca=marca, modelo=modelo, anio=anio, color=color, combustible=comb, matricula=mat,
        bastidor=vin(), kilometraje=km, tipo_vehiculo=tipo, itv_vencimiento=itv, seguro_vencimiento=seg, impuesto_vencimiento=imp,
        fecha_registro=str(HOY - dt.timedelta(days=random.randint(60, 120)))))
    cv_pend.append(dict(cliente_id=cli_id[ck], vehiculo_id=vid))

for f in cv_pend: ins('cliente_vehiculo', f)

# ---------- Productos ----------
PROD = {
 'aceite':  ('Aceite motor 5W30 sintético', 'ACE-5W30', 'litro', 9.90, 5.20, 38, 20),
 'faceite': ('Filtro de aceite', 'FIL-ACE-01', 'unidad', 12.50, 6.50, 14, 5),
 'faire':   ('Filtro de aire', 'FIL-AIR-01', 'unidad', 18.00, 8.90, 6, 4),
 'fhab':    ('Filtro de habitáculo', 'FIL-HAB-01', 'unidad', 16.50, 7.40, 3, 4),
 'pastdel': ('Pastillas de freno delanteras (juego)', 'FRE-PAS-D', 'unidad', 54.00, 27.00, 8, 3),
 'discdel': ('Discos de freno delanteros (par)', 'FRE-DIS-D', 'unidad', 98.00, 52.00, 2, 2),
 'escob':   ('Escobillas limpiaparabrisas (juego)', 'ESC-JGO', 'unidad', 24.90, 11.00, 9, 4),
 'bateria': ('Batería 70 Ah', 'BAT-70', 'unidad', 119.00, 68.00, 2, 2),
 'refrig':  ('Líquido refrigerante', 'REF-G12', 'litro', 6.50, 2.90, 25, 10),
 'h7':      ('Lámpara H7', 'LAM-H7', 'unidad', 7.90, 2.60, 1, 6),
}
prod_id = {}
for k, (n, sku, ud, pv, co, st, mi) in PROD.items():
    prod_id[k] = uid()
    ins('productos', dict(id=prod_id[k], empresa_id=E, nombre=n, sku=sku, unidad=ud, precio_venta=pv, costo=co, stock_actual=0, stock_minimo=mi, activo=True))

# ---------- Proveedores y compras ----------
PROV = {'levante': ('Recambios Levante S.L.', 'B03918274', 30), 'sur': ('Frenos y Neumáticos del Sur S.L.', 'B30482916', 30), 'lubri': ('Lubricantes Mediterráneo S.A.', 'A46193827', 15)}
prov_id = {}
for k, (n, nif, dias) in PROV.items():
    prov_id[k] = uid()
    ins('proveedores', dict(id=prov_id[k], empresa_id=E, nombre=n, nif=nif, dias_pago=dias, activo=True))
COMPRAS = [
 ('lubri', 'LM-26-1187', dt.date(2026, 11, 3), 15, 'pagada', dt.date(2026, 11, 10), [('aceite', 60, 5.20), ('refrig', 30, 2.90)]),
 ('levante', 'RL/2026/0942', dt.date(2026, 11, 6), 30, 'pagada', dt.date(2026, 11, 20), [('faceite', 20, 6.50), ('faire', 10, 8.90), ('fhab', 8, 7.40), ('h7', 10, 2.60)]),
 ('sur', 'FNS-4471', dt.date(2026, 11, 12), 15, 'pendiente', None, [('pastdel', 10, 27.00), ('discdel', 4, 52.00), ('escob', 10, 11.00)]),
 ('levante', 'RL/2026/1015', dt.date(2026, 11, 24), 30, 'pendiente', None, [('bateria', 3, 68.00)]),
]
for pk, num, f, dias, est, fpago, lineas in COMPRAS:
    out.append({'op': 'rpc', 'fn': 'guardar_compra', 'args': dict(p_proveedor_id=prov_id[pk], p_numero=num, p_fecha=str(f), p_vencimiento=str(f + dt.timedelta(days=dias)),
        p_notas=None, p_pagada=(est == 'pagada'), p_fecha_pago=str(fpago) if fpago else None, p_actualizar_coste=False,
        p_lineas=[dict(producto_id=prod_id[prk], descripcion=PROD[prk][0], cantidad=c, precio_unitario=p, iva_pct=21) for prk, c, p in lineas])})

# ---------- Órdenes ----------
HORA = 45.0
def mo(desc, horas, precio=HORA, hecho=True, mins=None): return ('mano_de_obra', desc, horas, precio, None, hecho, mins)
def pr(k, cant): return ('producto', PROD[k][0], cant, PROD[k][3], k, False, None)
ORD = []  # se rellenan abajo
def orden(**kw): ORD.append(kw)

# Entregadas (historial sept-nov); fx_* = datos fijos de las pruebas automáticas
orden(k='o01', cli='antonio', veh='veh-qashqai', estado='entregado', recep=dt.date(2026,9,8), entrega=dt.date(2026,9,10), km=118200, tec='javier', problema='Revisión de los 120.000 km.', lineas=[mo('Revisión general', 1.5), pr('aceite', 5), pr('faceite', 1), pr('faire', 1)], aceite=True)
orden(k='o02', cli='laura', veh='veh-picasso', estado='entregado', recep=dt.date(2026,9,15), entrega=dt.date(2026,9,16), km=164900, tec='marta', problema='Chirrían los frenos al parar.', lineas=[mo('Sustitución de pastillas de freno delanteras', 1), pr('pastdel', 1)])
orden(k='o03', cli='miguel', veh='veh-serie3', estado='entregado', recep=dt.date(2026,9,22), entrega=dt.date(2026,9,24), km=150100, tec='raul', problema='Testigo de motor encendido y pierde potencia.', lineas=[mo('Diagnosis electrónica', 1), mo('Sustitución de válvula EGR', 3)])
orden(k='o04', cli='sofia', veh='veh-sandero', estado='entregado', recep=dt.date(2026,9,29), entrega=dt.date(2026,9,29), km=49800, tec='javier', problema='Cambio de aceite.', lineas=[mo('Cambio de aceite y filtro', 0.5), pr('aceite', 4), pr('faceite', 1)], aceite=True)
orden(k='o05', cli='levante', veh='veh-transit', estado='entregado', recep=dt.date(2026,10,6), entrega=dt.date(2026,10,8), km=205300, tec='marta', problema='Vibración al frenar en autovía.', lineas=[mo('Sustitución de discos y pastillas delanteros', 2), pr('discdel', 1), pr('pastdel', 1)])
orden(k='o06', cli='david', veh='veh-corsa', estado='entregado', recep=dt.date(2026,10,9), entrega=dt.date(2026,10,9), km=85900, tec='raul', problema='No arranca por las mañanas.', lineas=[mo('Comprobación del circuito de carga', 0.5), mo('Sustitución de batería', 0.5), pr('bateria', 1)])
orden(k='o07', cli='elena', veh='veh-tucson', estado='entregado', recep=dt.date(2026,10,14), entrega=dt.date(2026,10,14), km=27900, tec='javier', problema='Primera revisión.', lineas=[mo('Revisión general', 1), pr('fhab', 1)])
orden(k='o08', cli='alberto', veh='veh-vito', estado='entregado', recep=dt.date(2026,10,20), entrega=dt.date(2026,10,22), km=186700, tec='javier', problema='Pierde refrigerante.', lineas=[mo('Sustitución de manguito de refrigeración', 1.5), pr('refrig', 6)])
orden(k='o09', cli='carmen', veh='veh-test-02', estado='entregado', recep=dt.date(2026,10,26), entrega=dt.date(2026,10,27), km=40100, tec='marta', problema='Revisión antes de un viaje.', lineas=[mo('Revisión general', 1), pr('escob', 1), pr('h7', 2)])
orden(k='o10', cli='pablo', veh='veh-golf', estado='entregado', recep=dt.date(2026,10,30), entrega=dt.date(2026,10,31), km=131200, tec='javier', problema='Cambio de aceite y filtros.', lineas=[mo('Cambio de aceite y filtros', 1), pr('aceite', 5), pr('faceite', 1), pr('faire', 1), pr('fhab', 1)], aceite=True)
# noviembre (las 6 primeras se facturan)
orden(k='o11', cli='daniela', veh='veh-corolla', estado='entregado', recep=dt.date(2026,11,2), entrega=dt.date(2026,11,3), km=66100, tec='javier', problema='Mantenimiento anual.', lineas=[mo('Mantenimiento anual', 1.5), pr('aceite', 4), pr('faceite', 1), pr('fhab', 1)], aceite=True, factura='pagada')
orden(k='o12', cli='javierm', veh='veh-test-01', estado='entregado', recep=dt.date(2026,11,4), entrega=dt.date(2026,11,5), km=97300, tec='marta', problema='Ruido en la rueda delantera derecha.', lineas=[mo('Sustitución de rodamiento de rueda', 1.5, 45.0), mo('Alineado de dirección', 0.5)], factura='vencida')
orden(k='o13', cli='antonio', veh='veh-sportage', estado='entregado', recep=dt.date(2026,11,9), entrega=dt.date(2026,11,11), km=38400, tec='marta', problema='Revisión y ruido al frenar.', lineas=[mo('Revisión general', 1), pr('aceite', 5), pr('faceite', 1)], aceite=True, factura='pagada', insp_hist=True)
orden(k='o14', cli='levante', veh='veh-kangoo', estado='entregado', recep=dt.date(2026,11,12), entrega=dt.date(2026,11,13), km=154900, tec='javier', problema='Revisión de flota.', lineas=[mo('Revisión de flota', 1), pr('aceite', 5), pr('faceite', 1), pr('faire', 1)], aceite=True, factura='pagada')
orden(k='o15', cli='laura', veh='veh-picasso', estado='entregado', recep=dt.date(2026,11,16), entrega=dt.date(2026,11,17), km=167800, tec='raul', problema='No enfría el aire acondicionado.', lineas=[mo('Carga de aire acondicionado', 1, 65.0), pr('fhab', 1)], factura='pagada')  # fx entregada y facturada
orden(k='o16', cli='miguel', veh='veh-serie3', estado='entregado', recep=dt.date(2026,11,18), entrega=dt.date(2026,11,19), km=153800, tec='raul', problema='Testigo de airbag encendido.', lineas=[mo('Diagnosis electrónica', 1), mo('Sustitución de conector de airbag del asiento', 1)], factura='emitida')
orden(k='o17', cli='david', veh='veh-corsa', estado='entregado', recep=dt.date(2026,11,20), entrega=dt.date(2026,11,20), km=87600, tec='marta', problema='Cambio de escobillas y lámpara.', lineas=[mo('Sustitución de escobillas y lámpara', 0.5, 45.0), pr('escob', 1), pr('h7', 1)])  # sin facturar
orden(k='o18', cli='sofia', veh='veh-sandero', estado='entregado', recep=dt.date(2026,11,23), entrega=dt.date(2026,11,24), km=52100, tec='javier', problema='Ruido en el escape.', lineas=[mo('Sustitución de abrazadera y junta del escape', 1, 45.0), mo('Material de escape', 1, 50.0, )])  # fx entregada sin factura: 95 € + IVA = 114,95 €
# en curso
orden(k='o19', cli='alberto', veh='veh-vito', estado='listo', recep=dt.date(2026,11,25), km=189300, tec='javier', problema='Cambio de aceite y filtros.', lineas=[mo('Cambio de aceite y filtros', 1), pr('aceite', 7), pr('faceite', 1), pr('faire', 1)], aceite=True, notif=True)
orden(k='o20', cli='carmen', veh='veh-test-02', estado='cancelado', recep=dt.date(2026,11,25), km=41200, problema='Presupuesto de pintura del paragolpes.', lineas=[mo('Pintura de paragolpes trasero', 4, 45.0)], presu='enviado', aprob=False)
orden(k='o21', cli='elena', veh='veh-tucson', estado='listo', recep=dt.date(2026,11,26), km=29400, tec='raul', problema='Actualización de software del sistema híbrido.', lineas=[mo('Actualización de software', 1)], notif=False)
orden(k='o22', cli='lucia', veh='veh-308', estado='en_reparacion', recep=dt.date(2026,11,27), km=104900, tec='javier', problema='Revisión de los 105.000 km y ruido al frenar.', lineas=[mo('Revisión general', 1.5, hecho=True, mins=90), pr('aceite', 5), pr('faceite', 1), mo('Revisión del sistema de frenos', 0.5, hecho=False)], aceite=True, insp='borrador')
orden(k='o23', cli='levante', veh='veh-transit', estado='en_reparacion', recep=dt.date(2026,11,28), km=211500, tec='marta', problema='Revisión de flota.', lineas=[mo('Revisión de flota', 1, hecho=True, mins=60), pr('aceite', 7), pr('faceite', 1)], aceite=True, insp='respondida')
orden(k='o24', cli='miguel', veh='veh-serie3', estado='recibido', recep=dt.date(2026,11,30), km=154200, tec='raul', problema='Viene a pasar la ITV: revisión previa.', lineas=[mo('Revisión previa a la ITV', 1, hecho=False)], pre_itv=True)
orden(k='o25', cli='daniela', veh='veh-corolla', estado='recibido', recep=dt.date(2026,11,30), km=67300, tec='marta', problema='Pinchazo en la rueda trasera izquierda.', lineas=[mo('Reparación de pinchazo', 0.5, hecho=False)])
# presupuestos
orden(k='o26', cli='antonio', veh='veh-sportage', estado='presupuesto', recep=dt.date(2026,11,26), km=38900, problema='Cambio de neumáticos delanteros.', lineas=[mo('Montaje y equilibrado (2 ruedas)', 1, 30.0), mo('Neumáticos 215/60 R17 (2 uds.)', 2, 98.0)], presu='enviado', aprob=True, acepta='Antonio Fernández Gómez')
orden(k='o27', cli='laura', veh='veh-picasso', estado='presupuesto', recep=dt.date(2026,11,27), km=168700, problema='Sustitución del kit de embrague.', lineas=[mo('Sustitución de kit de embrague', 5), mo('Kit de embrague', 1, 285.0)], presu='enviado')
orden(k='o28', cli='pablo', veh='veh-golf', estado='presupuesto', recep=dt.date(2026,11,30), km=132800, problema='Escobillas gastadas.', lineas=[mo('Sustitución de escobillas', 0.25, 20.0), mo('Escobillas (juego)', 1, 25.0)])  # fx firma: 30 € + IVA = 36,30 €
orden(k='o29', cli='david', veh='veh-corsa', estado='presupuesto', recep=dt.date(2026,11,30), km=87600, problema='Kit de distribución.', lineas=[mo('Sustitución de kit de distribución y bomba de agua', 4), mo('Kit de distribución con bomba de agua', 1, 189.0)])

ORD.sort(key=lambda o: (o['recep'], o['k']))
num = {}
for i, o in enumerate(ORD, 1):
    num[o['k']] = f"OT-2026-{i:03d}"

ot_id = {}
eventos = []
lineas_out = []
for o in ORD:
    k = o['k']; oid = 'ot-demo-' + k; ot_id[k] = oid
    tecn = TEC[o['tec']][0] if o.get('tec') else None
    est = o['estado']
    sub = round(sum(l[2] * l[3] for l in o['lineas']), 2); iva = round(sub * 0.21, 2); tot = round(sub + iva, 2)
    o['sub'], o['iva'], o['tot'] = sub, iva, tot
    presu = o.get('presu', 'enviado' if est != 'presupuesto' else 'pendiente')
    aprob = o.get('aprob', True if est in ('recibido', 'en_reparacion', 'listo', 'entregado') else None)
    if est == 'presupuesto' and 'aprob' not in o: aprob = None
    recep = o['recep']; cre = ts(recep - dt.timedelta(days=1 if est != 'presupuesto' else 0), 9 + (len(k) % 3), 15)
    fila = dict(id=oid, empresa_id=E, numero=num[k], vehiculo_id=o['veh'], cliente_id=cli_id[o['cli']], estado=est,
        fecha_recepcion=str(recep), fecha_entrega=str(o['entrega']) if o.get('entrega') else None,
        fecha_estimada_entrega=str(recep + dt.timedelta(days=2)) if est in ('recibido', 'en_reparacion') else None,
        kilometraje_entrada=o.get('km', 0), descripcion_problema=o['problema'], tecnico_asignado=tecn,
        subtotal=sub, iva_pct=21, total_iva=iva, total=tot, presupuesto_estado=presu, presupuesto_aprobado=aprob,
        notificacion_enviada=o.get('notif', True if est == 'entregado' else None), es_cambio_aceite=o.get('aceite', False), es_pre_itv=o.get('pre_itv', False),
        created_at=cre, checklist_observaciones=None)
    if o.get('aceite') and est in ('listo', 'entregado', 'en_reparacion'):
        fila.update(filtro_aceite='cambiado', filtro_aire='cambiado' if any(l[4] == 'faire' for l in o['lineas']) else 'no_cambiado',
                    filtro_combustible='no_cambiado', filtro_habitaculo='cambiado' if any(l[4] == 'fhab' for l in o['lineas']) else 'no_cambiado')
    if est == 'entregado' and o.get('aceite'):
        fila['aceite_anotado_en'] = ts(o['entrega'], 12)
    if o.get('acepta'):
        veh_desc = f"{veh[o['veh']]['marca']} {veh[o['veh']]['modelo']} ({veh[o['veh']]['mat']})"
        t = f"{tot:.2f}".replace('.', ',')
        fila.update(aceptacion_presupuesto_nombre=o['acepta'], aceptacion_presupuesto_en=ts(recep, 19, 42), aceptacion_presupuesto_total=tot,
            aceptacion_presupuesto_texto=f"Acepto el presupuesto {num[k]} para {veh_desc} por un importe de {t} € (IVA incluido) y autorizo la realización de los trabajos descritos.",
            aceptacion_presupuesto_ip='83.45.112.20', aceptacion_presupuesto_dispositivo='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148')
    ins('ordenes_trabajo', fila)
    # líneas
    for pos, (tipo, desc, cant, precio, pk, hecho, mins) in enumerate(o['lineas']):
        completado = (est in ('listo', 'entregado')) or (hecho and est == 'en_reparacion' and tipo == 'mano_de_obra')
        lineas_out.append(dict(id=uid(), ot_id=oid, tipo=tipo, descripcion=desc, cantidad=cant, precio_unitario=precio,
            costo_unitario=PROD[pk][4] if pk else None, subtotal=round(cant * precio, 2), posicion=pos, producto_id=prod_id[pk] if pk else None,
            completado=completado if tipo == 'mano_de_obra' else False, notificado_cliente=True,
            duracion_min=(mins or int(cant * 60)) if (tipo == 'mano_de_obra' and completado and cant * 60 >= 5) else None))
    # historial
    ev = [(cre, 'Presupuesto creado' if est == 'presupuesto' or presu == 'enviado' else 'Orden creada')]
    correo = [c for c in CLI if c[0] == o['cli']][0][4]
    if presu == 'enviado': ev.append((ts(recep - dt.timedelta(days=1) if est != 'presupuesto' else recep, 12, 5), f'Presupuesto enviado al cliente por correo ({correo}).'))
    if o.get('acepta'): ev.append((ts(recep, 19, 42), f"Presupuesto aceptado por {o['acepta']} desde el portal (importe {o['tot']:.2f} €).".replace('.', ',', 1) if False else f"Presupuesto aceptado por {o['acepta']} desde el portal (importe {str(f'{tot:.2f}').replace('.', ',')} €)."))
    if aprob is False and est == 'cancelado': ev.append((ts(recep, 18, 20), 'Presupuesto rechazado por el cliente desde el portal.'))
    if est in ('recibido', 'en_reparacion', 'listo', 'entregado'): ev.append((ts(recep, 8, 40), 'Vehículo recibido en taller'))
    if est in ('en_reparacion', 'listo', 'entregado') and tecn: ev.append((ts(recep, 9, 30), f'Reparación iniciada por {tecn} desde su Portal.'))
    if est in ('listo', 'entregado') and tecn: ev.append((ts(o.get('entrega') or recep, 13, 10), f'{tecn} marcó el vehículo como listo: todas las tareas hechas.'))
    if est == 'entregado': ev.append((ts(o['entrega'], 18, 15), 'Vehículo entregado al cliente'))
    if est == 'cancelado': ev.append((ts(recep, 18, 25), 'Orden cancelada'))
    for f, d in ev: eventos.append(dict(id=uid(), ot_id=oid, fecha=f, descripcion=d))

for l in lineas_out: ins('lineas_ot', l)
for e in eventos: ins('eventos_ot', e)

# ---------- Inspecciones ----------
PUNTOS = json.loads(open(os.path.join(AQUI, 'puntos.json')).read())
def inspeccion(k, estado, marcas, extra, con_ids=False):
    o = [x for x in ORD if x['k'] == k][0]; iid = uid(); pids = {}
    fila = dict(id=iid, empresa_id=E, orden_id=ot_id[k], vehiculo_id=o['veh'], cliente_id=cli_id[o['cli']], estado=estado, km=o.get('km'),
                realizada_por=TEC[o['tec']][0], plantilla_nombre='Estándar', created_at=ts(o['recep'], 9, 45))
    fila.update(extra); ins('inspecciones', fila)
    for cat, nom, pos in PUNTOS:
        pid = uid(); pids[nom] = pid
        m = marcas.get(nom, ('bien',) if estado != 'borrador' or pos <= 14 else (None,))
        est = m[0]
        ins('inspeccion_puntos', dict(id=pid, inspeccion_id=iid, empresa_id=E, categoria=cat, nombre=nom, posicion=pos, estado=est,
            nota=m[1] if len(m) > 1 else None, reparacion=m[2] if len(m) > 2 else None, precio=m[3] if len(m) > 3 else None, decision=m[4] if len(m) > 4 else None), guardar_id=con_ids)
    return iid, pids

# o22: el mecánico la está rellenando
inspeccion('o22', 'borrador', {
  'Pastillas delanteras': ('urgente', 'Pastillas al límite: causan el ruido al frenar.', 'Sustitución de pastillas de freno delanteras', None),
  'Trasero izquierdo': ('atencion', 'Dibujo a 3 mm; conviene cambiarlo antes del invierno.'),
  'Escobillas': ('atencion', 'Dejan marcas en el cristal.'),
}, {})
# o23: el cliente aprobó una reparación que aún no está en la orden («Hoy» lo avisa)
o23 = [x for x in ORD if x['k'] == 'o23'][0]
inspeccion('o23', 'respondida', {
  'Discos o tambores traseros': ('urgente', 'Discos traseros por debajo del espesor mínimo.', 'Sustitución de discos y pastillas traseros', 185.0, 'aprobado'),
  'Escobillas': ('atencion', 'Escobillas cuarteadas.', 'Sustitución de escobillas', 24.9, 'rechazado'),
}, dict(terminada_en=ts(dt.date(2026,11,28), 12, 30), enviada_en=ts(dt.date(2026,11,28), 12, 40), respondida_en=ts(dt.date(2026,11,29), 9, 12),
        aceptacion_nombre='Transportes Levante S.L.', aceptacion_en=ts(dt.date(2026,11,29), 9, 12), aceptacion_total=185.0,
        aceptacion_texto='Acepto las siguientes reparaciones del informe de inspección del 28 de noviembre de 2026 de Ford Transit Custom (8814LBN): Discos o tambores traseros (185,00 €). Importe total: 185,00 € (IVA no incluido), y autorizo su realización.',
        aceptacion_ip='83.45.112.31', aceptacion_dispositivo='Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Mobile Safari/537.36'))
eventos2 = [(ot_id['o23'], ts(dt.date(2026,11,28), 12, 40), 'Inspección enviada al cliente por correo (flota@example.com).'),
            (ot_id['o23'], ts(dt.date(2026,11,29), 9, 12), 'Transportes Levante S.L. aprobó desde el portal 1 de 2 reparación(es) de la inspección (185,00 € + IVA); rechazó 1. Pendiente de añadirlas a la orden.')]
# o13 (histórica): aprobada y ya añadida a la orden
iid13, p13 = inspeccion('o13', 'respondida', {
  'Pastillas delanteras': ('urgente', 'Pastillas al 10 %.', 'Sustitución de pastillas de freno delanteras', 90.0, 'aprobado'),
}, dict(terminada_en=ts(dt.date(2026,11,9), 11, 0), enviada_en=ts(dt.date(2026,11,9), 11, 10), respondida_en=ts(dt.date(2026,11,9), 13, 2),
        aceptacion_nombre='Antonio Fernández Gómez', aceptacion_en=ts(dt.date(2026,11,9), 13, 2), aceptacion_total=90.0,
        aceptacion_texto='Acepto las siguientes reparaciones del informe de inspección del 9 de noviembre de 2026 de Kia Sportage (2245LKM): Pastillas delanteras (90,00 €). Importe total: 90,00 € (IVA no incluido), y autorizo su realización.',
        aceptacion_ip='83.45.112.20', aceptacion_dispositivo='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Mobile/15E148'), con_ids=True)
o13 = [x for x in ORD if x['k'] == 'o13'][0]
ins('lineas_ot', dict(id=uid(), ot_id=ot_id['o13'], tipo='mano_de_obra', descripcion='Sustitución de pastillas de freno delanteras', cantidad=1, precio_unitario=90.0, subtotal=90.0,
    posicion=9, completado=True, notificado_cliente=True, duracion_min=60, inspeccion_punto_id=p13['Pastillas delanteras']), guardar_id=True)
o13['sub'] = round(o13['sub'] + 90, 2); o13['iva'] = round(o13['sub'] * 0.21, 2); o13['tot'] = round(o13['sub'] + o13['iva'], 2)
upd('ordenes_trabajo', ot_id['o13'], dict(subtotal=o13['sub'], total_iva=o13['iva'], total=o13['tot']))
eventos2 += [(ot_id['o13'], ts(dt.date(2026,11,9), 13, 2), 'Antonio Fernández Gómez aprobó desde el portal 1 de 1 reparación(es) de la inspección (90,00 € + IVA). Pendiente de añadirlas a la orden.'),
             (ot_id['o13'], ts(dt.date(2026,11,9), 13, 20), 'Añadidas 1 reparación(es) aprobadas de la inspección (90,00 € + IVA).')]
for oid, f, d in eventos2: ins('eventos_ot', dict(id=uid(), ot_id=oid, fecha=f, descripcion=d))
upd('ordenes_trabajo', ot_id['o23'], dict(mecanico_actualizado_en=ts(dt.date(2026,11,29), 9, 12)))

# ---------- Facturas (borrador; se emiten en orden de fecha más abajo) ----------
fact = []
for o in ORD:
    if not o.get('factura'): continue
    fid = uid(); f = o['entrega']; venc = f + dt.timedelta(days=15 if o['factura'] == 'vencida' else 30)
    ins('facturas', dict(id=fid, empresa_id=E, numero='§null', cliente_id=cli_id[o['cli']], vehiculo_id=o['veh'], fecha=str(f), fecha_vencimiento=str(venc),
        estado='borrador', subtotal=o['sub'], iva_pct=21, total_iva=o['iva'], total=o['tot'], created_at=ts(f, 18, 30)))
    lin = [l for l in lineas_out if l['ot_id'] == ot_id[o['k']]]
    if o['k'] == 'o13': lin.append(dict(descripcion='Sustitución de pastillas de freno delanteras', cantidad=1, precio_unitario=90.0, subtotal=90.0))
    for i, l in enumerate(lin):
        ins('lineas_factura', dict(id=uid(), factura_id=fid, descripcion=l['descripcion'], cantidad=l['cantidad'], precio_unitario=l['precio_unitario'], subtotal=l['subtotal'], posicion=i))
    ins('factura_ot', dict(factura_id=fid, ot_id=ot_id[o['k']]))
    fact.append((f, fid, o['factura']))
for f, fid, fin in sorted(fact):
    upd('facturas', fid, dict(estado='emitida'))
for f, fid, fin in sorted(fact):
    if fin in ('pagada', 'vencida'): upd('facturas', fid, dict(estado=fin))

# ---------- Citas ----------
CITAS = [
 (dt.date(2026,11,30), 9, 0, 60, 'sofia', 'veh-sandero', 'Revisión general', 'marta', 'confirmada', 'taller', None),
 (dt.date(2026,11,30), 16, 30, 60, 'pablo', 'veh-golf', 'Ruido en la suspensión delantera', 'javier', 'pendiente', 'taller', None),
 (dt.date(2026,12,1), 10, 0, 90, 'alberto', 'veh-vito', 'Cambio de neumáticos', 'marta', 'confirmada', 'taller', None),
 (dt.date(2026,12,2), 9, 30, 60, None, None, 'Revisión previa a la ITV', None, 'pendiente', 'online', ('Rocío', 'Benítez Lara', '600000301', 'rocio.benitez@example.com', 'Seat Ibiza 2016')),
 (dt.date(2026,12,3), 11, 0, 60, 'miguel', 'veh-serie3', 'Diagnosis: testigo de motor', 'raul', 'confirmada', 'taller', None),
 (dt.date(2026,12,4), 8, 30, 120, 'levante', 'veh-kangoo', 'Revisión de flota', 'javier', 'confirmada', 'taller', None),
]
for d, h, m, dur, ck, vid, motivo, tk, est, origen, contacto in CITAS:
    fila = dict(id=uid(), empresa_id=E, fecha_hora=ts(d, h, m), duracion_minutos=dur, cliente_id=cli_id[ck] if ck else None, vehiculo_id=vid,
                motivo=motivo, tecnico_id=tec_id[tk] if tk else None, estado=est, origen=origen)
    if contacto:
        fila.update(contacto_nombre=contacto[0], contacto_apellidos=contacto[1], contacto_telefono=contacto[2], contacto_correo=contacto[3],
                    vehiculo_descripcion=contacto[4], token_cliente='§gen_random_uuid()::text', consentimiento_en=ts(dt.date(2026,11,29), 21, 14))
    ins('citas', fila)

# ---------- Stock final (el que se ve en Inventario) ----------
for k, v in PROD.items():
    upd('productos', prod_id[k], dict(stock_actual=v[5]))

open(os.path.join(AQUI, 'ops.json'), 'w').write(json.dumps(out, ensure_ascii=False))
sql = ''
resumen = {o['k']: (num[o['k']], o['estado'], o['tot'], veh[o['veh']]['mat'], o['cli']) for o in ORD}
open(os.path.join(AQUI, 'resumen.json'), 'w').write(json.dumps(resumen, ensure_ascii=False, indent=1))
print(len(out), 'operaciones')
