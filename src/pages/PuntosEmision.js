import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';

function PuntosEmision() {
    const [puntos, setPuntos] = useState([]);
    const [ubicaciones, setUbicaciones] = useState([]);
    const [mensaje, setMensaje] = useState('');
    const [esError, setEsError] = useState(false);
    const [form, setForm] = useState({
        ubicacion_id: '',
        codigo_estab: '001',
        pto_emi: '002',
        direccion: '',
    });

    const cargar = useCallback(async () => {
        try {
            const [p, u] = await Promise.all([api.getPuntosEmision(), api.getUbicaciones()]);
            setPuntos(p.data);
            setUbicaciones(u.data);
            if (u.data.length > 0 && !form.ubicacion_id) {
                setForm(f => ({ ...f, ubicacion_id: String(u.data[0].id) }));
            }
        } catch (e) {
            setMensaje(e.response?.data?.detail || 'No se pudieron cargar los puntos de emisión.');
            setEsError(true);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => { cargar(); }, [cargar]);

    const crear = async (e) => {
        e.preventDefault();
        if (!form.ubicacion_id) {
            setMensaje('Selecciona la sede.');
            setEsError(true);
            return;
        }
        try {
            const r = await api.crearPuntoEmision({
                ubicacion_id: parseInt(form.ubicacion_id, 10),
                codigo_estab: form.codigo_estab,
                pto_emi: form.pto_emi,
                direccion: form.direccion,
            });
            setMensaje(`Serie ${r.data.serie} creada. Su secuencial arranca en 1.`);
            setEsError(false);
            setForm({ ...form, direccion: '' });
            await cargar();
        } catch (err) {
            setMensaje(err.response?.data?.detail || 'Error al crear el punto de emisión.');
            setEsError(true);
        }
    };

    const desactivar = async (punto) => {
        if (!window.confirm(
            `¿Desactivar la serie ${punto.codigo_estab}-${punto.pto_emi}?\n\n` +
            `Dejará de usarse para facturar, pero las facturas ya emitidas se conservan.`
        )) return;
        try {
            await api.desactivarPuntoEmision(punto.id);
            setMensaje('Serie desactivada.');
            setEsError(false);
            await cargar();
        } catch (err) {
            setMensaje(err.response?.data?.detail || 'Error al desactivar.');
            setEsError(true);
        }
    };

    return (
        <section className="ui-section">
            <div className="ui-section-head">
                <div>
                    <h2>Puntos de emisión</h2>
                    <p>Cada serie (establecimiento + punto) tiene su propia numeración.</p>
                </div>
            </div>

            <div className="ui-table-wrap">
                <table className="ui-table">
                    <thead>
                        <tr>
                            <th>Serie</th>
                            <th>Sede</th>
                            <th>Dirección</th>
                            <th className="is-right">Última factura</th>
                            <th>Estado</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {puntos.length === 0 ? (
                            <tr><td colSpan="6"><div className="ui-empty">No hay series configuradas.</div></td></tr>
                        ) : puntos.map(p => (
                            <tr key={p.id}>
                                <td><strong>{p.codigo_estab}-{p.pto_emi}</strong></td>
                                <td>{p.ubicacion || p.ubicacion_id}</td>
                                <td>{p.direccion}</td>
                                <td className="is-right is-mono">
                                    {p.ultimo_factura ? String(p.ultimo_factura).padStart(9, '0') : '—'}
                                </td>
                                <td>
                                    <span className={`ui-badge ${p.activo ? 'is-success' : 'is-danger'}`}>
                                        {p.activo ? 'Activa' : 'Inactiva'}
                                    </span>
                                </td>
                                <td>
                                    {p.activo && (
                                        <button className="ui-btn ui-btn-danger ui-btn-sm" onClick={() => desactivar(p)}>
                                            Desactivar
                                        </button>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="ui-section-body">
                <h3 style={{ fontSize: '1rem', marginTop: 0 }}>Agregar serie</h3>
                <p className="ui-help" style={{ marginBottom: 12 }}>
                    Para una caja nueva en la misma sucursal usa el mismo establecimiento y cambia el punto
                    de emisión (001 → 002). Para una sucursal nueva, registra antes el establecimiento en el SRI.
                </p>
                <form className="ui-form" onSubmit={crear}>
                    <div className="ui-grid" style={{ gridTemplateColumns: '1.3fr 0.8fr 0.8fr', gap: 12 }}>
                        <div className="ui-field">
                            <label>Sede</label>
                            <select className="ui-select" value={form.ubicacion_id}
                                onChange={(e) => setForm({ ...form, ubicacion_id: e.target.value })}>
                                {ubicaciones.map(u => (
                                    <option key={u.id} value={u.id}>{u.nombre}</option>
                                ))}
                            </select>
                        </div>
                        <div className="ui-field">
                            <label>Establecimiento</label>
                            <input className="ui-input" maxLength={3} value={form.codigo_estab}
                                onChange={(e) => setForm({ ...form, codigo_estab: e.target.value })} />
                        </div>
                        <div className="ui-field">
                            <label>Punto de emisión</label>
                            <input className="ui-input" maxLength={3} value={form.pto_emi}
                                onChange={(e) => setForm({ ...form, pto_emi: e.target.value })} />
                        </div>
                    </div>
                    <div className="ui-field">
                        <label>Dirección del establecimiento</label>
                        <input className="ui-input" value={form.direccion}
                            onChange={(e) => setForm({ ...form, direccion: e.target.value })}
                            placeholder="La que saldrá impresa en la factura" required />
                    </div>
                    <button type="submit" className="ui-btn ui-btn-primary">Crear serie</button>
                </form>

                {mensaje && (
                    <p className={`ui-msg ${esError ? 'is-error' : 'is-ok'}`} style={{ marginTop: 12 }}>{mensaje}</p>
                )}
            </div>
        </section>
    );
}

export default PuntosEmision;