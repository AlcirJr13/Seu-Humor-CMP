// src/app/dashboard/page.tsx
'use client';

import { createClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

// --- Tipagens e Configurações ---

type Vote = {
  humor: string;
  created_at: string;
};

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const MOOD_ORDER = ['MUITO BEM', 'BEM', 'OK/NEUTRO', 'RUIM', 'MUITO RUIM'];

const COLORS: Record<string, string> = {
  'MUITO BEM': '#28a745',
  'BEM': '#5cb85c',
  'OK/NEUTRO': '#ffc107',
  'RUIM': '#fd7e14',
  'MUITO RUIM': '#dc3545',
};

const MOOD_SCORES: Record<string, number> = {
  'MUITO BEM': 5,
  'BEM': 4,
  'OK/NEUTRO': 3,
  'RUIM': 2,
  'MUITO RUIM': 1,
};

// --- Componente Principal ---

export default function DashboardPage() {
  const [allVotes, setAllVotes] = useState<Vote[]>([]);
  const [loading, setLoading] = useState(true);

  // Efeito para buscar TODOS os dados e se inscrever para atualizações em tempo real
  useEffect(() => {
    const fetchData = async () => {
      const { data, error } = await supabase
        .from('votos')
        .select('humor, created_at')
        .order('created_at', { ascending: false });

      if (error) {
        console.error("Erro ao buscar dados:", error);
        setLoading(false);
        return;
      }

      setAllVotes(data);
      setLoading(false);
    };

    fetchData();

    const channel = supabase.channel('table-db-changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'votos' },
        (payload) => {
          console.log('Novo voto recebido, atualizando dashboard...', payload);
          setAllVotes(currentVotes => [payload.new as Vote, ...currentVotes]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // --- Funções de Processamento de Dados ---

  // Lógica para os gráficos diários (Manhã e Tarde)
  const getDailyData = () => {
    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    const todayVotes = allVotes.filter(v => new Date(v.created_at) >= startOfToday);

    // MUDANÇA PRINCIPAL ACONTECE AQUI DENTRO
    const process = (votes: Vote[]) => {
      const total = votes.length;
      if (total === 0) {
        // Retorna todas as categorias com 0 se não houver votos
        return MOOD_ORDER.map(mood => ({ name: mood, value: 0, percentage: 0 }));
      }

      const counts = votes.reduce((acc, vote) => {
        acc[vote.humor] = (acc[vote.humor] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      // Mapeia a partir da ORDEM FIXA, garantindo a sequência correta
      return MOOD_ORDER.map(mood => {
        const count = counts[mood] || 0;
        return {
          name: mood,
          value: count,
          percentage: parseFloat(((count / total) * 100).toFixed(1)),
        }
      });
    };

    const morningVotes = todayVotes.filter(v => new Date(v.created_at).getHours() < 12);
    const afternoonVotes = todayVotes.filter(v => new Date(v.created_at).getHours() >= 12);

    return {
      morningData: process(morningVotes),
      afternoonData: process(afternoonVotes)
    };
  };
  const { morningData, afternoonData } = getDailyData();

  // Função para Distribuição Geral (Pizza)
  const getOverallDistributionData = () => {
    const counts = allVotes.reduce((acc, vote) => {
      acc[vote.humor] = (acc[vote.humor] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const dataForChart = MOOD_ORDER.map(mood => ({
      name: mood,
      value: counts[mood] || 0,
    })).filter(item => item.value > 0); // Filtra para não poluir a pizza com valores 0

    return dataForChart;
  };

  // Função para Evolução Semanal (Linha)
  const getWeeklyEvolutionData = () => {
    const votesByDay: Record<number, { totalScore: number; count: number }> = { 1: { totalScore: 0, count: 0 }, 2: { totalScore: 0, count: 0 }, 3: { totalScore: 0, count: 0 }, 4: { totalScore: 0, count: 0 }, 5: { totalScore: 0, count: 0 } };
    const dayNames = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

    allVotes.forEach(vote => {
      const dayOfWeek = new Date(vote.created_at).getDay();
      if (dayOfWeek >= 1 && dayOfWeek <= 5) {
        votesByDay[dayOfWeek].totalScore += MOOD_SCORES[vote.humor] || 0;
        votesByDay[dayOfWeek].count++;
      }
    });

    return Object.keys(votesByDay).map(day => ({
      name: dayNames[parseInt(day)],
      "Nota Média": votesByDay[parseInt(day)].count > 0 ? parseFloat((votesByDay[parseInt(day)].totalScore / votesByDay[parseInt(day)].count).toFixed(2)) : 0,
    }));
  };

  // Função para Comparativo (Semanal e Mensal)
  const getComparisonData = (period: 'week' | 'month') => {
    const now = new Date();
    let startOfCurrentPeriod: Date, startOfPreviousPeriod: Date, endOfPreviousPeriod: Date;

    if (period === 'week') {
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1);
      startOfCurrentPeriod = new Date(now.getFullYear(), now.getMonth(), diff);
      startOfCurrentPeriod.setHours(0, 0, 0, 0);

      endOfPreviousPeriod = new Date(startOfCurrentPeriod);
      startOfPreviousPeriod = new Date(new Date(endOfPreviousPeriod).setDate(endOfPreviousPeriod.getDate() - 7));
    } else {
      startOfCurrentPeriod = new Date(now.getFullYear(), now.getMonth(), 1);

      endOfPreviousPeriod = new Date(startOfCurrentPeriod);
      startOfPreviousPeriod = new Date(new Date(endOfPreviousPeriod).setMonth(endOfPreviousPeriod.getMonth() - 1));
    }

    const currentPeriodVotes = allVotes.filter(v => new Date(v.created_at) >= startOfCurrentPeriod);
    const previousPeriodVotes = allVotes.filter(v => new Date(v.created_at) >= startOfPreviousPeriod && new Date(v.created_at) < endOfPreviousPeriod);

    const process = (votes: Vote[]) => {
      if (votes.length === 0) return {};
      const counts = votes.reduce((acc, vote) => {
        acc[vote.humor] = (acc[vote.humor] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);
      return counts;
    }

    const currentData = process(currentPeriodVotes);
    const previousData = process(previousPeriodVotes);

    return MOOD_ORDER.map(mood => ({
      name: mood,
      "Período Atual": currentData[mood] || 0,
      "Período Anterior": previousData[mood] || 0,
    }));
  };

  // Função para Mapa de Calor (simplificado por hora)
  const getHeatmapData = () => {
    const votesByHour: Record<number, { totalScore: number; count: number }> = {};
    for (let i = 7; i <= 18; i++) {
      votesByHour[i] = { totalScore: 0, count: 0 };
    }
    allVotes.forEach(vote => {
      const hour = new Date(vote.created_at).getHours();
      if (votesByHour[hour]) {
        votesByHour[hour].totalScore += MOOD_SCORES[vote.humor] || 0;
        votesByHour[hour].count++;
      }
    });
    return Object.keys(votesByHour).map(hour => ({
      name: `${hour}h`,
      "Nota Média": votesByHour[parseInt(hour)].count > 0 ? parseFloat((votesByHour[parseInt(hour)].totalScore / votesByHour[parseInt(hour)].count).toFixed(2)) : 0,
    }));
  };

  if (loading) {
    return <div className="text-center mt-10 text-gray-800">Carregando dados...</div>;
  }

  // --- Renderização da Página ---
  return (
    <div className="p-4 md:p-10">
      <h1 className="text-3xl font-bold mb-10 text-center text-white">Dashboard de Humor</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">

        {/* Gráfico da Manhã (Ordem Corrigida) */}
        <div className="bg-white p-5 rounded-lg shadow">
          <h2 className="text-xl text-gray-800 font-semibold mb-4 text-center">Humor de Hoje (Manhã)</h2>
          {morningData.some(d => d.value > 0) ? ( // Renderiza somente se houver algum voto
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={morningData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis tickFormatter={(tick) => `${tick}%`} />
                <Tooltip formatter={(value, name, props) => [`${props.payload.value} votos (${value}%)`, name]} />
                <Legend />
                <Bar dataKey="percentage" name="Porcentagem" fill="#007bff" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-center text-gray-500 h-full flex items-center justify-center">Nenhum voto registrado pela manhã.</p>
          )}
        </div>

        {/* Gráfico da Tarde (Ordem Corrigida) */}
        <div className="bg-white p-5 rounded-lg shadow">
          <h2 className="text-xl text-gray-800 font-semibold mb-4 text-center">Humor de Hoje (Tarde)</h2>
          {afternoonData.some(d => d.value > 0) ? ( // Renderiza somente se houver algum voto
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={afternoonData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis tickFormatter={(tick) => `${tick}%`} />
                <Tooltip formatter={(value, name, props) => [`${props.payload.value} votos (${value}%)`, name]} />
                <Legend />
                <Bar dataKey="percentage" name="Porcentagem" fill="#007bff" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-center text-gray-500 h-full flex items-center justify-center">Nenhum voto registrado pela tarde.</p>
          )}
        </div>

        {/* Distribuição Geral */}
        <div className="bg-white p-5 rounded-lg shadow">
          <h2 className="text-xl text-gray-800 font-semibold mb-4 text-center">Distribuição Geral</h2>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={getOverallDistributionData()} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                {getOverallDistributionData().map((entry) => (
                  <Cell key={`cell-${entry.name}`} fill={COLORS[entry.name]} />
                ))}
              </Pie>
              <Tooltip formatter={(value, name) => [`${value} votos`, name]} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Comparativo Semanal */}
        <div className="bg-white p-5 rounded-lg shadow lg:col-span-1">
          <h2 className="text-xl text-gray-800 font-semibold mb-4 text-center">Comparativo Semanal (Nº Votos)</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={getComparisonData('week')}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="Período Atual" name="Esta Semana" fill="#82ca9d" />
              <Bar dataKey="Período Anterior" name="Semana Passada" fill="#8884d8" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Comparativo Mensal */}
        <div className="bg-white p-5 rounded-lg shadow lg:col-span-2">
          <h2 className="text-xl text-gray-800 font-semibold mb-4 text-center">Comparativo Mensal (Nº Votos)</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={getComparisonData('month')}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="Período Atual" name="Este Mês" fill="#82ca9d" />
              <Bar dataKey="Período Anterior" name="Mês Passado" fill="#8884d8" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Evolução do Humor na Semana */}
        <div className="bg-white p-5 rounded-lg shadow lg:col-span-3">
          <h2 className="text-xl text-gray-800 font-semibold mb-4 text-center">Evolução da Nota Média de Humor na Semana</h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={getWeeklyEvolutionData()}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis domain={[1, 5]} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="Nota Média" stroke="#8884d8" strokeWidth={2} activeDot={{ r: 8 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Mapa de Calor Simplificado */}
        <div className="bg-white p-5 rounded-lg shadow lg:col-span-3">
          <h2 className="text-xl text-gray-800 font-semibold mb-4 text-center">Nota Média de Humor por Hora do Dia</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={getHeatmapData()}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis domain={[1, 5]} allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="Nota Média" fill="#ffc658" />
            </BarChart>
          </ResponsiveContainer>
        </div>

      </div>
    </div>
  );
}