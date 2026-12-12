import React, { useState } from 'react';
import api from '../services/api';

function Liquidaciones({ onDone }) {
    const [origen, setOrigen] = useState('tarjeta');
    const [bruto, setBruto] = useState('');
    const [comisiones, setComisiones] = useState('');
    const [devoluciones, setDevoluciones] = useState('');
    const [mensaje, setMensaje] = useState('');
    const [enviando, setEnviando] = useState(false);

    const num = (v) => parseFloat(v) || 0;
    const neto = Math.max(num(bruto) - num(comisiones) - num(devoluciones), 0);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (num(bruto) <= 0) return alert('El monto bruto debe ser mayor que cero.');

        setEnviando(true);
        setMensaje('');
        try {
            const r = await api.crearLiquidacion({
                origen,
                monto_bruto: num(bruto),
                comisiones: num(comisiones),
                devoluciones: num(devoluciones),
            });
            setMensaje(`${r.data.mensaje} (bruto $${num(bruto).toFixed(2)}, neto $${neto.toFixed(2)})`);
            setBruto('');
            setComisiones('');
            setDevoluciones('');
            if (onDone) onDone();
        } catch (err) {
            setMensaje(err.response?.data?.detail || 'Error al liquidar.');
        } finally {
            setEnviando(false);
        }
    };

    return (
        <div className="new-expense-panel" style={{ marginTop: '20px' }}>
            <h2>Liquidar tarjeta / Pedidos Ya</h2>
            <form onSubmit={handleSubmit}>
                <label>Origen:</label>
                <select value={origen} onChange={(e) => setOrigen(e.target.value)}>
                    <option value="tarjeta">Tarjeta (Payphone)</option>
                    <option value="pedidosya">Pedidos Ya</option>
                </select>

                <label>Monto bruto recibido ($):</label>
                <input type="number" step="0.01" value={bruto} onChange={(e) => setBruto(e.target.value)} required />

                <label>Comisiones ($):</label>
                <input type="number" step="0.01" value={comisiones} onChange={(e) => setComisiones(e.target.value)} />

                <label>Devoluciones ($):</label>
                <input type="number" step="0.01" value={devoluciones} onChange={(e) => setDevoluciones(e.target.value)} />

                <p style={{ margin: '8px 0', fontWeight: 600 }}>
                    Neto al banco: ${neto.toFixed(2)}
                </p>

                <button type="submit" disabled={enviando} style={{ width: '100%' }}>
                    {enviando ? 'Liquidando...' : 'Registrar liquidación'}
                </button>
            </form>
            {mensaje && <p className="status-message">{mensaje}</p>}
        </div>
    );
}

export default Liquidaciones;