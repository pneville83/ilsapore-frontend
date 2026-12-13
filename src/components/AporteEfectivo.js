import React, { useState } from 'react';
import api from '../services/api';

function AporteEfectivo({ onDone }) {
    const [monto, setMonto] = useState('');
    const [notas, setNotas] = useState('');
    const [mensaje, setMensaje] = useState('');
    const [esError, setEsError] = useState(false);
    const [enviando, setEnviando] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!monto || parseFloat(monto) <= 0) {
            setMensaje('Ingresa un monto mayor que cero.');
            setEsError(true);
            return;
        }

        setEnviando(true);
        setMensaje('');
        try {
            const r = await api.crearAporteCaja({ monto: parseFloat(monto), notas: notas || null });
            setMensaje(r.data.mensaje);
            setEsError(false);
            setMonto('');
            setNotas('');
            if (onDone) onDone();
        } catch (err) {
            setMensaje(err.response?.data?.detail || 'Error al registrar el aporte.');
            setEsError(true);
        } finally {
            setEnviando(false);
        }
    };

    return (
        <section className="ui-section">
            <div className="ui-section-head">
                <div>
                    <h2>Ingresar efectivo</h2>
                    <p>Cambio inicial o refuerzo de caja.</p>
                </div>
            </div>
            <div className="ui-section-body">
                <form className="ui-form" onSubmit={handleSubmit}>
                    <div className="ui-field">
                        <label>Monto ($)</label>
                        <input
                            className="ui-input"
                            type="number"
                            step="0.01"
                            value={monto}
                            onChange={(e) => setMonto(e.target.value)}
                            placeholder="20.00"
                            required
                        />
                    </div>
                    <div className="ui-field">
                        <label>Nota (opcional)</label>
                        <input
                            className="ui-input"
                            value={notas}
                            onChange={(e) => setNotas(e.target.value)}
                            placeholder="Cambio inicial del día"
                        />
                        <span className="ui-help">No es una venta: solo aumenta el efectivo disponible.</span>
                    </div>
                    <button type="submit" className="ui-btn ui-btn-primary ui-btn-block" disabled={enviando}>
                        {enviando ? 'Guardando...' : 'Registrar aporte'}
                    </button>
                    {mensaje && (
                        <p className={`ui-msg ${esError ? 'is-error' : 'is-ok'}`}>{mensaje}</p>
                    )}
                </form>
            </div>
        </section>
    );
}

export default AporteEfectivo;