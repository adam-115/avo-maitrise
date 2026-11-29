package com.avo.mappers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.time.LocalDateTime;

import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;

import com.avo.dtos.ScreeningMatchDTO;
import com.avo.entities.ScreeningMatch;

/**
 * La photo retenue d'une revue doit arriver au front (le builder écrit à la main du DTO ne connaît pas ces champs),
 * et une mise à jour depuis un DTO ne doit jamais l'écraser.
 */
class ScreeningMatchMapperPhotoTest {

    private final ScreeningMatchMapper mapper = Mappers.getMapper(ScreeningMatchMapper.class);

    @Test
    void lesChampsPhotoSontTransmisAuFront() {
        ScreeningMatch m = new ScreeningMatch();
        m.setId(1L);
        m.setPhotoObjectName("objet-minio");
        m.setPhotoPageUrl("https://commons.wikimedia.org/wiki/File:x.jpg");
        m.setPhotoImageUrl("https://upload.wikimedia.org/x.jpg");
        m.setPhotoSelectedBy("analyste");
        LocalDateTime at = LocalDateTime.of(2026, 11, 29, 1, 13);
        m.setPhotoSelectedAt(at);

        ScreeningMatchDTO dto = mapper.toDto(m);

        assertEquals("https://commons.wikimedia.org/wiki/File:x.jpg", dto.getPhotoPageUrl());
        assertEquals("analyste", dto.getPhotoSelectedBy());
        assertEquals(at, dto.getPhotoSelectedAt());
    }

    @Test
    void unDtoNeRemplitJamaisLaPhoto() {
        ScreeningMatchDTO dto = new ScreeningMatchDTO();
        dto.setId(1L);
        dto.setPhotoPageUrl("https://exemple.fr");
        dto.setPhotoSelectedBy("quelqu'un");

        ScreeningMatch entity = mapper.toEntity(dto);

        assertNull(entity.getPhotoPageUrl());
        assertNull(entity.getPhotoSelectedBy());
        assertNull(entity.getPhotoObjectName());
    }
}
