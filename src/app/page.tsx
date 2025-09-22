// src/app/page.tsx

'use client'; // Importante! Diz ao Next.js que este é um componente interativo do lado do cliente

import { useState } from 'react';

// Vamos definir nossos humores aqui. Fica mais fácil de gerenciar.
const moods = [
  { name: 'MUITO BEM', emoji: '🤩', color: 'bg-blue-500' },
  { name: 'BEM', emoji: '😄', color: 'bg-green-500' },
  { name: 'OK/NEUTRO', emoji: '😐', color: 'bg-yellow-500' },
  { name: 'RUIM', emoji: '😟', color: 'bg-orange-500' },
  { name: 'MUITO RUIM', emoji: '😡', color: 'bg-red-500' },
];

export default function HomePage() {
  const [message, setMessage] = useState(''); // Para mostrar uma mensagem de agradecimento

  const handleVote = async (mood: string) => {
    try {
      const response = await fetch('/api/vote', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ mood: mood }),
      });

      if (!response.ok) {
        throw new Error('Falha ao registrar o voto.');
      }

      setMessage('Obrigado por votar! Tenha um ótimo dia!');
      console.log('Voto enviado com sucesso:', mood);

    } catch (error) {
      console.error(error);
      setMessage('Ocorreu um erro. Tente novamente.');
    } finally {
      // Esconde a mensagem depois de alguns segundos
      setTimeout(() => {
        setMessage('');
      }, 5000);
    }
  };

  return (
    <main className="flex flex-col items-center justify-center min-h-screen bg-gray-100 p-4">
      <div className="bg-white p-8 rounded-xl shadow-lg text-center max-w-md w-full">
        <h1 className="text-4xl font-bold text-gray-800 mb-8">
          COMO VOCÊ ESTÁ SE SENTINDO HOJE?
        </h1>

        <div className="space-y-4">
          {moods.map((mood) => (
            <button
              key={mood.name}
              onClick={() => handleVote(mood.name)}
              className={`w-full text-white font-bold py-4 px-6 rounded-lg text-2xl flex items-center justify-center transition-transform transform hover:scale-105 ${mood.color}`}
            >
              <span className="text-4xl mr-4">{mood.emoji}</span>
              {mood.name}
            </button>
          ))}
        </div>

        {message && (
          <p className="mt-8 text-2xl font-semibold text-green-600">
            {message}
          </p>
        )}
      </div>
    </main>
  );
}