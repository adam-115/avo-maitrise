package com.avo.mappers;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.factory.Mappers;

import com.avo.dtos.ScreeningMatchDTO;
import com.avo.entities.ScreeningMatch;

@Mapper(componentModel = "spring")
public interface ScreeningMatchMapper {

    ScreeningMatchMapper INSTANCE = Mappers.getMapper(ScreeningMatchMapper.class);

    // Setters plutôt que le builder écrit à la main du DTO, qui ne connaît pas les champs photo
    @org.mapstruct.BeanMapping(builder = @org.mapstruct.Builder(disableBuilder = true))
    @Mapping(source = "client", target = "clientEntityDTO")
    @Mapping(source = "screeningExecution", target = "screeningExecutionDTO")
    ScreeningMatchDTO toDto(ScreeningMatch screeningMatch);

    @Mapping(source = "clientEntityDTO", target = "client")
    @Mapping(source = "uboDTO", target = "ubo")
    @Mapping(source = "screeningExecutionDTO", target = "screeningExecution")
    // La photo n'est modifiée que par /api/screening/matches/{id}/photo
    @Mapping(target = "photoObjectName", ignore = true)
    @Mapping(target = "photoContentType", ignore = true)
    @Mapping(target = "photoImageUrl", ignore = true)
    @Mapping(target = "photoPageUrl", ignore = true)
    @Mapping(target = "photoSelectedBy", ignore = true)
    @Mapping(target = "photoSelectedAt", ignore = true)
    ScreeningMatch toEntity(ScreeningMatchDTO screeningMatchDTO);
}
