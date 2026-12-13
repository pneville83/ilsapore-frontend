import React, { useEffect, useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import api from '../services/api';
import { getLocationFilter } from '../utils/sessionUtils';

const money = (v) => `$${(parseFloat(v) || 0).toFixed(2)}`;
const pct = (v) => `${(parseFloat(v) || 0).toFixed(1)}%`;

const iso = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dia = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dia}`;
};

const hoyDate = () => new Date();
const restarDias = (d, n) => {
    const c = new Date(d);
    c.setDate(c.getDate() - n);
    return c;
};

function presets() {
    const hoy = hoyDate();
    const primeroMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const inicioMesPasado = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
    const finMesPasado = new Date(hoy.getFullYear(), hoy.getMonth(), 0);

    return {
        hoy: { desde: iso(hoy), hasta: iso(hoy) },
        ayer: { desde: iso(restarDias(hoy, 1)), hasta: iso(restarDias(hoy, 1)) },
        semana: { desde: iso(restarDias(hoy, 6)), hasta: iso(hoy) },
        mes: { desde: iso(primeroMes), hasta: iso(hoy) },
        mes_pasado: { desde: iso(inicioMesPasado), hasta: iso(finMesPasado) },
    };
}

function Card({ titulo, valor, detalle, destacado, negativo }) {
    return (
        <div style={{
            padding: '10px 12px',
            borderRadius: '10px',
            background: destacado ? '#eef7ee' : '#f7f7f9',
            border: destacado ? '1px solid #cde5cd' : '1px solid transparent',
            minWidth: '150px',
        }}>
            <div style={{ fontSize: '0.72rem', color: '#666', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                {titulo}
            </div>
            <div style={{ fontSize: '1.25rem', fontWeight: 700, color: negativo ? '#c62828' : '#222' }}>
                {valor}
            </div>
            {detalle && <div style={{ fontSize: '0.75rem', color: '#777' }}>{detalle}</div>}
        </div>
    );
}

function DashboardPeriodo() {
    const [rango, setRango] = useState(presets().mes);
    const [presetActivo, setPresetActivo] = useState('mes');
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [cargando, setCargando] = useState(false);

    const aplicarPreset = (clave) => {
        const p = presets();
        if (p[clave]) {
            setRango(p[clave]);
            setPresetActivo(clave);
        }
    };

    const cargar = useCallback(async () => {
        setCargando(true);
        setError('');
        try {
            const params = { desde: rango.desde, hasta: rango.hasta };
            const filtro = getLocationFilter();
            if (filtro) params.ubicacion_id = parseInt(filtro, 10);
            const r = await api.getReportePeriodo(params);
            setData(r.data);
        } catch (e) {
            setError(e.response?.data?.detail || 'No se pudo cargar el reporte.');
            setData(null);
        } finally {
            setCargando(false);
        }
    }, [rango]);

    useEffect(() => { cargar(); }, [cargar]);

    const exportar = () => {
        if (!data) return;

        const wb = XLSX.utils.book_new();

        const resumen = [
            { Concepto: 'Desde', Valor: data.rango.desde },
            { Concepto: 'Hasta', Valor: data.rango.hasta },
            { Concepto: 'Pedidos', Valor: data.ventas.pedidos },
            { Concepto: 'Ventas', Valor: data.ventas.total },
            { Concepto: 'Ticket promedio', Valor: data.ventas.ticket_promedio },
            { Concepto: 'Costo de productos', Valor: data.rentabilidad.costo_productos },
            { Concepto: 'Ganancia bruta', Valor: data.rentabilidad.ganancia_bruta },
            { Concepto: 'Margen bruto %', Valor: data.rentabilidad.margen_bruto_pct },
            { Concepto: 'Gastos del negocio', Valor: data.rentabilidad.gastos_negocio },
            { Concepto: 'Compras', Valor: data.rentabilidad.compras },
            { Concepto: 'Ganancia neta', Valor: data.rentabilidad.ganancia_neta },
            { Concepto: 'Margen neto %', Valor: data.rentabilidad.margen_neto_pct },
            { Concepto: 'Retiros personales', Valor: data.retiros_personales },
            { Concepto: 'Caja del período', Valor: data.caja.caja_periodo },
            { Concepto: 'Por cobrar plataformas', Valor: data.caja.por_cobrar_plataformas },
        ];
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(resumen), 'Resumen');

        if (data.productos && data.productos.length) {
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(
                data.productos.map(p => ({
                    Producto: p.nombre,
                    Variacion: p.variacion,
                    Cantidad: p.cantidad,
                    Ingresos: p.ingresos,
                    Costo: p.costo,
                    Ganancia: p.ganancia,
                }))
            ), 'Productos');
        }

        if (data.por_dia && data.por_dia.length) {
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(
                data.por_dia.map(d => ({
                    Dia: d.dia,
                    Ventas: d.ventas,
                    Costo: d.costo,
                    Ganancia: d.ganancia,
                }))
            ), 'Por dia');
        }

        if (data.gastos_detalle && data.gastos_detalle.length) {
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(
                data.gastos_detalle.map(g => ({
                    Fecha: g.fecha,
                    Descripcion: g.descripcion,
                    Tipo: g.tipo,
                    Metodo: g.metodo_pago,
                    Monto: g.monto,
                }))
            ), 'Gastos');
        }

        XLSX.writeFile(wb, `reporte_${data.rango.desde}_${data.rango.hasta}.xlsx`);
    };

    const botonPreset = (clave, texto) => (
        <button
            key={clave}
            onClick={() => aplicarPreset(clave)}
            style={{
                padding: '6px 12px',
                borderRadius: '16px',
                border: '1px solid #ccc',
                background: presetActivo === clave ? '#222' : '#fff',
                color: presetActivo === clave ? '#fff' : '#333',
                cursor: 'pointer',
            }}
        >
            {texto}
        </button>
    );

    const maxVenta = data && data.por_dia.length
        ? Math.max(...data.por_dia.map(d => d.ventas), 1)
        : 1;

    return (
        <div style={{
            margin: '20px 0',
            padding: '16px',
            borderRadius: '12px',
            background: '#fff',
            boxShadow: '0 1px 4px rgba(0,0,0,.08)',
        }}>
            <h2 style={{ marginTop: 0 }}>Resumen por período</h2>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
                {botonPreset('hoy', 'Hoy')}
                {botonPreset('ayer', 'Ayer')}
                {botonPreset('semana', 'Últimos 7 días')}
                {botonPreset('mes', 'Este mes')}
                {botonPreset('mes_pasado', 'Mes pasado')}
            </div>

            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '16px', alignItems: 'flex-end' }}>
                <div>
                    <label style={{ fontSize: '0.8rem', display: 'block' }}>Desde</label>
                    <input
                        type="date"
                        value={rango.desde}
                        onChange={(e) => {
                            setRango({ ...rango, desde: e.target.value });
                            setPresetActivo('personalizado');
                        }}
                    />
                </div>
                <div>
                    <label style={{ fontSize: '0.8rem', display: 'block' }}>Hasta</label>
                    <input
                        type="date"
                        value={rango.hasta}
                        onChange={(e) => {
                            setRango({ ...rango, hasta: e.target.value });
                            setPresetActivo('personalizado');
                        }}
                    />
                </div>
                <button onClick={cargar} disabled={cargando}>
                    {cargando ? 'Cargando...' : 'Actualizar'}
                </button>
                <button onClick={exportar} disabled={!data || cargando}>
                    Exportar a Excel
                </button>
            </div>

            {error && <p style={{ color: '#c62828' }}>{error}</p>}

            {data && (
                <>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px' }}>
                        <Card
                            titulo="Ventas"
                            valor={money(data.ventas.total)}
                            detalle={`${data.ventas.pedidos} pedidos · ticket ${money(data.ventas.ticket_promedio)}`}
                            destacado
                        />
                        <Card
                            titulo="Ganancia bruta"
                            valor={money(data.rentabilidad.ganancia_bruta)}
                            detalle={`margen ${pct(data.rentabilidad.margen_bruto_pct)}`}
                        />
                        <Card
                            titulo="Ganancia neta"
                            valor={money(data.rentabilidad.ganancia_neta)}
                            detalle={`margen ${pct(data.rentabilidad.margen_neto_pct)}`}
                            destacado
                            negativo={data.rentabilidad.ganancia_neta < 0}
                        />
                        <Card titulo="Gastos del negocio" valor={money(data.rentabilidad.gastos_negocio)} />
                        <Card titulo="Compras (insumos)" valor={money(data.rentabilidad.compras)} />
                        <Card titulo="Retiros personales" valor={money(data.retiros_personales)} />
                        <Card titulo="Caja del período" valor={money(data.caja.caja_periodo)} />
                        <Card titulo="Por cobrar" valor={money(data.caja.por_cobrar_plataformas)} />
                    </div>

                    {data.por_dia.length > 0 && (
                        <div style={{ marginBottom: '18px' }}>
                            <h3 style={{ fontSize: '0.95rem' }}>Ventas por día</h3>
                            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '6px', height: '100px' }}>
                                {data.por_dia.map(d => (
                                    <div key={d.dia} title={`${d.dia}: ${money(d.ventas)}`}
                                         style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1 }}>
                                        <div style={{
                                            width: '100%',
                                            maxWidth: '40px',
                                            height: `${Math.max((d.ventas / maxVenta) * 80, 2)}px`,
                                            background: '#4c8bf5',
                                            borderRadius: '3px 3px 0 0',
                                        }} />
                                        <span style={{ fontSize: '0.65rem', color: '#666', marginTop: '4px' }}>
                                            {d.dia.slice(5)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {data.productos.length > 0 && (
                        <div style={{ marginBottom: '18px' }}>
                            <h3 style={{ fontSize: '0.95rem' }}>Productos más vendidos</h3>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                                <thead>
                                    <tr style={{ textAlign: 'left', borderBottom: '1px solid #ddd' }}>
                                        <th>Producto</th>
                                        <th>Cant.</th>
                                        <th>Ingresos</th>
                                        <th>Costo</th>
                                        <th>Ganancia</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.productos.slice(0, 10).map((p, i) => (
                                        <tr key={i} style={{ borderBottom: '1px solid #f0f0f0' }}>
                                            <td>{p.nombre}{p.variacion ? ` (${p.variacion})` : ''}</td>
                                            <td>{p.cantidad}</td>
                                            <td>{money(p.ingresos)}</td>
                                            <td>{money(p.costo)}</td>
                                            <td>{money(p.ganancia)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {data.gastos_detalle.length > 0 && (
                        <div>
                            <h3 style={{ fontSize: '0.95rem' }}>Gastos y retiros del período</h3>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                                <thead>
                                    <tr style={{ textAlign: 'left', borderBottom: '1px solid #ddd' }}>
                                        <th>Fecha</th>
                                        <th>Descripción</th>
                                        <th>Tipo</th>
                                        <th>Monto</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.gastos_detalle.map((g, i) => (
                                        <tr key={i} style={{ borderBottom: '1px solid #f0f0f0' }}>
                                            <td>{g.fecha}</td>
                                            <td>{g.descripcion}</td>
                                            <td>{g.tipo}</td>
                                            <td>{money(g.monto)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

export default DashboardPeriodo;