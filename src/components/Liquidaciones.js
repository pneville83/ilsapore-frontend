import React, { useState } from 'react';
import api from '../services/api';

function Liquidaciones({ onDone }) {
    const [origen, setOrigen] = useState('tarjeta');
    const [bruto, setBruto] = useState('');
    const [comisiones, setComisiones] = useState('');
    const [devoluciones, setDevoluciones] = useState('');
    const [mensaje, setMensaje] = useState('');
    const [esError, setEsError] = useState(false);
    const [enviando, setEnviando] = useState(false);

    const num = (v) => parseFloat(v) || 0;
    const neto = Math.max(num(bruto) - num(comisiones) - num(devoluciones), 0);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (num(bruto) <= 0) {
            setMensaje('El monto bruto debe ser mayor que cero.');
            setEsError(true);
            return;
        }

        setEnviando(true);
        setMensaje('');
        try {
            const r = await api.crearLiquidacion({
                origen,
                monto_bruto: num(bruto),
                comisiones: num(comisiones),
                devoluciones: num(devoluciones),
            });
            setMensaje(r.data.mensaje);
            setEsError(false);
            setBruto('');
            setComisiones('');
            setDevoluciones('');
            if (onDone) onDone();
        } catch (err) {
            setMensaje(err.response?.data?.detail || 'Error al liquidar.');
            setEsError(true);
        } finally {
            setEnviando(false);
        }
    };

    return (
        <section className="ui-section">
            <div className="ui-section-head">
                <div>
                    <h2>Liquidar canal</h2>
                    <p>Tarjeta o Pedidos Ya hacia el banco.</p>
                </div>
            </div>
            <div className="ui-section-body">
                <form className="ui-form" onSubmit={handleSubmit}>
                    <div className="ui-field">
                        <label>Origen</label>
                        <select className="ui-select" value={origen} onChange={(e) => setOrigen(e.target.value)}>
                            <option value="tarjeta">Tarjeta (Payphone)</option>
                            <option value="pedidosya">Pedidos Ya</option>
                        </select>
                    </div>

                    <div className="ui-field">
                        <label>Monto bruto ($)</label>
                        <input
                            className="ui-input"
                            type="number"
                            step="0.01"
                            value={bruto}
                            onChange={(e) => setBruto(e.target.value)}
                            placeholder="0.00"
                            required
                        />
                    </div>

                    <div className="ui-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <div className="ui-field">
                            <label>Comisiones</label>
                            <input
                                className="ui-input"
                                type="number"
                                step="0.01"
                                value={comisiones}
                                onChange={(e) => setComisiones(e.target.value)}
                                placeholder="0.00"
                            />
                        </div>
                        <div className="ui-field">
                            <label>Devoluciones</label>
                            <input
                                className="ui-input"
                                type="number"
                                step="0.01"
                                value={devoluciones}
                                onChange={(e) => setDevoluciones(e.target.value)}
                                placeholder="0.00"
                            />
                        </div>
                    </div>

                    <div className="ui-kpi is-accent">
                        <span className="ui-kpi-label">Neto al banco</span>
                        <span className="ui-kpi-value">{`$${neto.toFixed(2)}`}</span>
                        <span className="ui-kpi-hint">Bruto − comisiones − devoluciones</span>
                    </div>

                    <button type="submit" className="ui-btn ui-btn-primary ui-btn-block" disabled={enviando}>
                        {enviando ? 'Liquidando...' : 'Registrar liquidación'}
                    </button>

                    {mensaje && (
                        <p className={`ui-msg ${esError ? 'is-error' : 'is-ok'}`}>{mensaje}</p>
                    )}
                </form>
            </div>
        </section>
    );
}

export default Liquidaciones;