import React, { useState } from 'react';
import api from '../services/api';

function AporteEfectivo({ onDone }) {
    const [monto, setMonto] = useState('');
    const [notas, setNotas] = useState('');
    const [mensaje, setMensaje] = useState('');
    const [enviando, setEnviando] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!monto || parseFloat(monto) <= 0) return alert('Ingresa un monto mayor que cero.');

        setEnviando(true);
        setMensaje('');
        try {
            const r = await api.crearAporteCaja({
                monto: parseFloat(monto),
                notas: notas || null,
            });
            setMensaje(r.data.mensaje);
            setMonto('');
            setNotas('');
            if (onDone) onDone();
        } catch (err) {
            setMensaje(err.response?.data?.detail || 'Error al registrar el aporte.');
        } finally {
            setEnviando(false);
        }
    };

    return (
        <div style={{
            marginTop: '24px',
            padding: '16px',
            border: '1px solid #ddd',
            borderRadius: '8px',
            background: '#fafafa',
        }}>
            <h2 style={{ marginTop: 0 }}>Ingresar efectivo a caja</h2>
            <p style={{ fontSize: '0.85rem', color: '#666', marginTop: 0 }}>
                Para cuando metes cambio o refuerzas el efectivo. No es una venta:
                no afecta la ganancia, solo aumenta lo disponible para gastar.
            </p>

            <form onSubmit={handleSubmit} style={{ maxWidth: '420px' }}>
                <label>Monto ($):</label>
                <input
                    type="number"
                    step="0.01"
                    value={monto}
                    onChange={(e) => setMonto(e.target.value)}
                    placeholder="Ej: 20.00"
                    required
                    style={{ width: '100%', padding: '8px', marginBottom: '8px', boxSizing: 'border-box' }}
                />

                <label>Nota (opcional):</label>
                <input
                    value={notas}
                    onChange={(e) => setNotas(e.target.value)}
                    placeholder="Ej: cambio inicial del día"
                    style={{ width: '100%', padding: '8px', marginBottom: '8px', boxSizing: 'border-box' }}
                />

                <button type="submit" disabled={enviando} style={{ width: '100%', padding: '10px' }}>
                    {enviando ? 'Guardando...' : 'Registrar aporte'}
                </button>
            </form>

            {mensaje && <p style={{ marginTop: '10px', fontWeight: 600 }}>{mensaje}</p>}
        </div>
    );
}

export default AporteEfectivo;