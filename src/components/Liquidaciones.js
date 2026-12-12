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
            setMensaje(r.data.mensaje);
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

    const inputStyle = {
        width: '100%',
        padding: '8px',
        marginBottom: '8px',
        boxSizing: 'border-box',
    };

    return (
        <div style={{
            marginTop: '24px',
            padding: '16px',
            border: '1px solid #ddd',
            borderRadius: '8px',
            background: '#fafafa',
        }}>
            <h2 style={{ marginTop: 0 }}>Liquidar tarjeta / Pedidos Ya</h2>
            <p style={{ fontSize: '0.85rem', color: '#666', marginTop: 0 }}>
                Mueve al banco el dinero cobrado por tarjeta o por la plataforma.
                Las comisiones y devoluciones se registran como gasto del negocio.
            </p>

            <form onSubmit={handleSubmit} style={{ maxWidth: '420px' }}>
                <label>Origen:</label>
                <select value={origen} onChange={(e) => setOrigen(e.target.value)} style={inputStyle}>
                    <option value="tarjeta">Tarjeta (Payphone)</option>
                    <option value="pedidosya">Pedidos Ya</option>
                </select>

                <label>Monto bruto recibido ($):</label>
                <input
                    type="number"
                    step="0.01"
                    value={bruto}
                    onChange={(e) => setBruto(e.target.value)}
                    required
                    style={inputStyle}
                />

                <label>Comisiones ($):</label>
                <input
                    type="number"
                    step="0.01"
                    value={comisiones}
                    onChange={(e) => setComisiones(e.target.value)}
                    style={inputStyle}
                />

                <label>Devoluciones ($):</label>
                <input
                    type="number"
                    step="0.01"
                    value={devoluciones}
                    onChange={(e) => setDevoluciones(e.target.value)}
                    style={inputStyle}
                />

                <p style={{ margin: '10px 0', fontWeight: 700, fontSize: '1.05rem' }}>
                    Neto al banco: ${neto.toFixed(2)}
                </p>

                <button type="submit" disabled={enviando} style={{ width: '100%', padding: '10px' }}>
                    {enviando ? 'Liquidando...' : 'Registrar liquidación'}
                </button>
            </form>

            {mensaje && (
                <p style={{ marginTop: '10px', fontWeight: 600 }}>{mensaje}</p>
            )}
        </div>
    );
}

export default Liquidaciones;