package com.avo.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.avo.dtos.ScreeningMatchDTO;
import com.avo.entities.ScreeningMatch;
import com.avo.entities.ScreeningMatchStatus;
import com.avo.mappers.ScreeningMatchMapper;
import com.avo.repositories.ScreeningMatchRepository;

/** Correspondances qui attendent une décision (fenêtre « Correspondance détectée »). */
class ScreeningMatchServicePendingTest {

    private static ScreeningMatch match(long id, String target, double score, ScreeningMatchStatus status, int minutesAgo) {
        ScreeningMatch m = new ScreeningMatch();
        m.setId(id);
        m.setYenteId(target);
        m.setScore(score);
        m.setStatus(status);
        m.setCreatedAt(LocalDateTime.now().minusMinutes(minutesAgo));
        return m;
    }

    @Test
    void seulementLaDerniereCorrespondanceParFicheSiElleEstEnAttente() {
        ScreeningMatchRepository repository = mock(ScreeningMatchRepository.class);
        ScreeningMatchMapper mapper = mock(ScreeningMatchMapper.class);
        when(mapper.toDto(any())).thenAnswer(inv -> {
            ScreeningMatch m = inv.getArgument(0);
            ScreeningMatchDTO dto = new ScreeningMatchDTO();
            dto.setId(m.getId());
            dto.setScore(m.getScore());
            return dto;
        });
        when(repository.findByClientId(7L)).thenReturn(List.of(
                // Fiche A : ancienne alerte classée faux positif, puis nouvelle alerte en attente → gardée
                match(1, "A", 0.60, ScreeningMatchStatus.FALSE_POSITIVE, 60),
                match(2, "A", 0.62, ScreeningMatchStatus.PENDING, 1),
                // Fiche B : en attente puis décidée (sanction confirmée) → écartée
                match(3, "B", 0.95, ScreeningMatchStatus.PENDING, 60),
                match(4, "B", 0.95, ScreeningMatchStatus.TRUE_POSITIVE_SANCTION, 1),
                // Fiche C : en attente, score le plus haut → en tête
                match(5, "C", 0.91, ScreeningMatchStatus.PENDING, 5)));

        ScreeningMatchService service = new ScreeningMatchService(repository, mapper, null, null, null, null, null);
        List<ScreeningMatchDTO> pending = service.findPendingForClient(7L);

        assertEquals(List.of(5L, 2L), pending.stream().map(ScreeningMatchDTO::getId).toList());
    }
}
